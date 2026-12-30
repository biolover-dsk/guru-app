import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, Loader2, Scaling, X } from 'lucide-react'
import { CANVAS_PRESETS } from '../../canvas/presets'
import { resizeCanvas, type ResizeFitMode } from '../../canvas/resize'
import {
  createCanvas,
  disposeCanvas,
  loadCanvasJSON,
  serializeCanvas,
} from '../../canvas/engine'
import { makeThumbnail } from '../../canvas/export'
import { createDesign, type DesignPage } from '../../types/design'
import { localRepository } from '../../features/projects/localRepository'
import { useEditorStore } from '../../store/useEditorStore'

const clampDim = (v: number) => Math.min(4096, Math.max(100, Math.round(v) || 100))

export default function MagicResizeModal() {
  const open = useEditorStore((s) => s.resizeOpen)
  const setOpen = useEditorStore((s) => s.setResizeOpen)
  const design = useEditorStore((s) => s.design)
  const navigate = useNavigate()
  const [presetId, setPresetId] = useState<string | null>(null)
  const [customW, setCustomW] = useState(1080)
  const [customH, setCustomH] = useState(1080)
  const [copyMode, setCopyMode] = useState(true)
  const [fit, setFit] = useState<ResizeFitMode>('smart')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open || !design) return null

  const preset = CANVAS_PRESETS.find((p) => p.id === presetId)
  const targetW = clampDim(preset ? preset.width : customW)
  const targetH = clampDim(preset ? preset.height : customH)

  const apply = async () => {
    const s = useEditorStore.getState()
    const canvas = s.canvas
    if (!canvas || !s.design) return
    setBusy(true)
    setError(null)
    try {
      const captured = s.captureCurrentPage() ?? s.design
      // Resize EVERY page offscreen (multi-page Magic Resize)
      const resizedPages: DesignPage[] = []
      let activeThumb: string | null = null
      for (let i = 0; i < captured.pages.length; i++) {
        const page = captured.pages[i]
        const el = document.createElement('canvas')
        const tmp = createCanvas(el, page.width, page.height, page.background)
        try {
          await loadCanvasJSON(tmp, page.canvasJSON, page.background)
          resizeCanvas(tmp, targetW, targetH, fit)
          resizedPages.push({ ...page, width: targetW, height: targetH,
            canvasJSON: serializeCanvas(tmp), thumbnail: makeThumbnail(tmp) ?? page.thumbnail ?? null })
          if (i === s.activePageIndex) activeThumb = makeThumbnail(tmp)
        } finally { disposeCanvas(tmp) }
      }
      if (copyMode) {
        const copy = createDesign(`${captured.title} (${targetW}×${targetH})`, targetW, targetH, presetId)
        copy.pages = resizedPages.map((pg) => ({ ...pg }))
        copy.thumbnail = resizedPages[0]?.thumbnail ?? activeThumb
        await localRepository.save(copy)
        setOpen(false)
        s.showToast('Copy resize ho gayi — naya design khul raha hai')
        navigate(`/editor/${copy.id}`)
      } else {
        s.history?.record(true)
        const activePage = resizedPages[s.activePageIndex]
        useEditorStore.setState({ design: { ...captured, width: targetW, height: targetH, presetId, pages: resizedPages } })
        canvas.setDimensions({ width: targetW, height: targetH })
        await loadCanvasJSON(canvas, activePage.canvasJSON, activePage.background)
        s.setZoom(Math.min(1, (window.innerWidth - 160) / targetW, (window.innerHeight - 220) / targetH))
        s.markDirty()
        setOpen(false)
        s.showToast(`Saare ${resizedPages.length} page ${targetW}×${targetH} ho gaye`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resize nahi ho paya')
    } finally { setBusy(false) }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Scaling className="text-violet-600" size={20} /> Magic Resize
          </h2>
          <button aria-label="Close" onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          Abhi ka size: {design.width} × {design.height} · {design.pages.length} page(s) — Magic Resize saare pages par lagega.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
          {CANVAS_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPresetId(p.id)}
              className={`text-left rounded-xl border-2 px-3 py-2 ${
                presetId === p.id
                  ? 'border-violet-600 bg-violet-50'
                  : 'border-gray-200 hover:border-violet-300'
              }`}
            >
              <div className="font-semibold text-sm">{p.name}</div>
              <div className="text-xs text-gray-500">{p.width} × {p.height}</div>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 mb-4">
          <span className="text-sm font-semibold">Custom:</span>
          <input
            aria-label="Custom width" type="number" min={100} max={4096}
            value={customW}
            onChange={(e) => { setCustomW(Number(e.target.value)); setPresetId(null) }}
            className="w-24 border rounded-lg px-2 py-1.5 text-sm"
          />
          <span className="text-gray-400">×</span>
          <input
            aria-label="Custom height" type="number" min={100} max={4096}
            value={customH}
            onChange={(e) => { setCustomH(Number(e.target.value)); setPresetId(null) }}
            className="w-24 border rounded-lg px-2 py-1.5 text-sm"
          />
          <span className="text-xs text-gray-400">100–4096 px</span>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={() => setCopyMode(true)}
            className={`text-left rounded-xl border-2 px-3 py-2.5 ${copyMode ? 'border-violet-600 bg-violet-50' : 'border-gray-200'}`}
          >
            <div className="font-semibold text-sm flex items-center gap-1"><Copy size={14} /> Copy &amp; Resize</div>
            <div className="text-xs text-gray-500">Purana design waise ka waisa rahega</div>
          </button>
          <button
            onClick={() => setCopyMode(false)}
            className={`text-left rounded-xl border-2 px-3 py-2.5 ${!copyMode ? 'border-violet-600 bg-violet-50' : 'border-gray-200'}`}
          >
            <div className="font-semibold text-sm">Isi design ko resize karo</div>
            <div className="text-xs text-gray-500">Undo se wapas bhi ho jayega</div>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            onClick={() => setFit('smart')}
            className={`text-left rounded-xl border-2 px-3 py-2.5 ${fit === 'smart' ? 'border-violet-600 bg-violet-50' : 'border-gray-200'}`}
          >
            <div className="font-semibold text-sm">Smart Fit</div>
            <div className="text-xs text-gray-500">Sab kuch frame ke andar dikhega</div>
          </button>
          <button
            onClick={() => setFit('fill')}
            className={`text-left rounded-xl border-2 px-3 py-2.5 ${fit === 'fill' ? 'border-violet-600 bg-violet-50' : 'border-gray-200'}`}
          >
            <div className="font-semibold text-sm">Fill Frame</div>
            <div className="text-xs text-gray-500">Poora frame bharega, kinare kat sakte hain</div>
          </button>
        </div>

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

        <button
          onClick={() => void apply()}
          disabled={busy}
          className="w-full inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold rounded-xl py-3"
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Scaling size={18} />}
          {busy ? 'Resize ho raha hai…' : `${targetW} × ${targetH} par resize karo`}
        </button>
      </div>
    </div>
  )
}
