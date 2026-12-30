import { useState } from 'react'
import type { FabricImage } from 'fabric'
import { Layers, Loader2, Sparkles, Type, X } from 'lucide-react'
import { activeObject, useEditorStore } from '../../store/useEditorStore'
import {
  applyMagicLayers,
  localMagicLayersProvider,
  type MagicLayer,
} from '../../features/ai/magicLayers'

export default function MagicLayersModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [ocr, setOcr] = useState(false)
  const [ocrLang, setOcrLang] = useState<'eng' | 'eng+hin'>('eng')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ label: string; pct: number | null } | null>(null)
  const [layers, setLayers] = useState<MagicLayer[] | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [notes, setNotes] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const reset = () => {
    setLayers(null)
    setChosen(new Set())
    setNotes([])
    setError(null)
    setProgress(null)
  }

  const analyze = async () => {
    const obj = activeObject()
    if (!obj || obj.type !== 'image') {
      setError('Pehle ek photo select karo')
      return
    }
    setBusy(true)
    setError(null)
    reset()
    try {
      const src = (obj as FabricImage).getSrc()
      const result = await localMagicLayersProvider.analyze(
        src,
        { ocr, ocrLang },
        (label, pct) => setProgress({ label, pct }),
      )
      setLayers(result.layers)
      setChosen(new Set(result.layers.map((l) => l.id)))
      setNotes(result.notes)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Magic Layers chal nahi paya. Internet check karke phir try karo (pehli baar AI model download hota hai).',
      )
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const apply = async () => {
    const s = useEditorStore.getState()
    const canvas = s.canvas
    const obj = activeObject()
    if (!canvas || !obj || obj.type !== 'image' || !layers) return
    const selectedLayers = layers.filter((l) => chosen.has(l.id))
    if (selectedLayers.length === 0) return
    setBusy(true)
    try {
      s.history?.record(true) // one atomic undo for the whole split
      await applyMagicLayers(canvas, obj as FabricImage, selectedLayers)
      s.markDirty()
      s.showToast(`${selectedLayers.length} layers ban gayi — original photo hide kar di hai`)
      reset()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Layers lag nahi payi')
    } finally {
      setBusy(false)
    }
  }

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Layers className="text-violet-600" size={20} /> Magic Layers
            <span className="text-[11px] font-bold bg-violet-100 text-violet-800 rounded-full px-2 py-0.5">
              BETA · ON-DEVICE
            </span>
          </h2>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          Photo ko background, subject/objects aur text ki alag editable layers
          me tod do. Sab phone/computer par hi hota hai — photo kahin upload
          nahi hoti.
        </p>

        {!layers && (
          <>
            <label className="flex items-center gap-2 text-sm cursor-pointer mb-2">
              <input
                type="checkbox"
                checked={ocr}
                onChange={(e) => setOcr(e.target.checked)}
                className="accent-violet-600 w-4 h-4"
              />
              <Type size={16} /> Photo ka text bhi alag layer banao (OCR)
            </label>
            {ocr && (
              <div className="flex gap-2 mb-3 ml-6">
                {(
                  [
                    ['eng', 'English'],
                    ['eng+hin', 'English + Hindi'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setOcrLang(id)}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold border-2 ${
                      ocrLang === id ? 'border-violet-600 bg-violet-50' : 'border-gray-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <p className="text-xs text-gray-400 mb-4">
              Pehli baar AI model download hoga (internet chahiye), uske baad
              offline bhi chalega.
            </p>
          </>
        )}

        {progress && (
          <div className="mb-4">
            <p className="text-sm text-gray-600 flex items-center gap-2 mb-1.5">
              <Loader2 size={16} className="animate-spin text-violet-600" />
              {progress.label}
              {progress.pct !== null && ` ${progress.pct}%`}
            </p>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-violet-600 transition-all"
                style={{ width: `${progress.pct ?? 30}%` }}
              />
            </div>
          </div>
        )}

        {layers && (
          <div className="flex flex-col gap-2 mb-3">
            {layers.map((layer) => (
              <label
                key={layer.id}
                className={`flex items-center gap-3 rounded-xl border-2 p-2.5 cursor-pointer ${
                  chosen.has(layer.id) ? 'border-violet-500 bg-violet-50' : 'border-gray-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={chosen.has(layer.id)}
                  onChange={() => toggle(layer.id)}
                  className="accent-violet-600 w-4 h-4 shrink-0"
                />
                {layer.dataUrl ? (
                  <span className="w-14 h-14 shrink-0 rounded-lg bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#fff_0%_50%)] bg-[length:12px_12px] overflow-hidden flex items-center justify-center">
                    <img src={layer.dataUrl} alt={layer.name} className="max-w-full max-h-full object-contain" />
                  </span>
                ) : (
                  <span className="w-14 h-14 shrink-0 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center font-bold px-1 text-center text-xs overflow-hidden">
                    {layer.text?.slice(0, 18)}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block font-semibold text-sm truncate">{layer.name}</span>
                  <span className="block text-xs text-gray-500 capitalize">
                    {layer.kind} layer{layer.note ? ` · ${layer.note}` : ''}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}

        {notes.map((n) => (
          <p key={n} className="text-xs text-gray-500 mb-1.5">ℹ️ {n}</p>
        ))}
        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

        {!layers ? (
          <button
            onClick={() => void analyze()}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold rounded-xl py-3"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {busy ? 'Layers ban rahi hain…' : 'Magic Layers banao'}
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={reset}
              disabled={busy}
              className="flex-1 border-2 border-gray-200 hover:border-violet-400 font-semibold rounded-xl py-3 text-sm"
            >
              Phir se try karo
            </button>
            <button
              onClick={() => void apply()}
              disabled={busy || chosen.size === 0}
              className="flex-[2] inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold rounded-xl py-3"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Layers size={18} />}
              {chosen.size} layers lagao
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
