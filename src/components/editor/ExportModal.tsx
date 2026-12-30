import { useState } from 'react'
import { Download, Loader2, X } from 'lucide-react'
import { useEditorStore } from '../../store/useEditorStore'
import { exportPages, type ExportFormat } from '../../canvas/export'

const FORMATS: { id: ExportFormat; label: string; hint: string }[] = [
  { id: 'png', label: 'PNG', hint: 'Best quality, transparent option' },
  { id: 'jpg', label: 'JPG', hint: 'Chhoti file size' },
  { id: 'svg', label: 'SVG', hint: 'Vector, print ke liye' },
  { id: 'pdf', label: 'PDF', hint: 'Print-ready document' },
]

export default function ExportModal() {
  const open = useEditorStore((s) => s.exportOpen)
  const setOpen = useEditorStore((s) => s.setExportOpen)
  const design = useEditorStore((s) => s.design)
  const [format, setFormat] = useState<ExportFormat>('png')
  const [scale, setScale] = useState<1 | 2 | 3>(1)
  const [transparent, setTransparent] = useState(false)
  const [scope, setScope] = useState<'current' | 'all'>('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const doExport = async () => {
    const store = useEditorStore.getState()
    const captured = store.captureCurrentPage()
    if (!captured) return
    setBusy(true)
    setError(null)
    try {
      await exportPages(captured.pages, {
        format,
        scale,
        transparent,
        title: captured.title ?? 'guru-design',
        scope: captured.pages.length > 1 ? scope : 'current',
        currentIndex: store.activePageIndex,
      })
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export nahi ho paya')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setOpen(false)}>
      <div
        className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Download design</h2>
          <button aria-label="Close" onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFormat(f.id)}
              className={`text-left rounded-xl border-2 px-3 py-2.5 ${
                format === f.id ? 'border-violet-600 bg-violet-50' : 'border-gray-200 hover:border-violet-300'
              }`}
            >
              <div className="font-bold">{f.label}</div>
              <div className="text-xs text-gray-500">{f.hint}</div>
            </button>
          ))}
        </div>

        {design && design.pages.length > 1 && (
          <div className="mb-4">
            <div className="text-sm font-semibold mb-1.5">Pages ({design.pages.length})</div>
            <div className="flex gap-2">
              <button onClick={() => setScope('current')} className={`flex-1 rounded-lg border-2 py-2 font-semibold text-sm ${scope === 'current' ? 'border-violet-600 bg-violet-50' : 'border-gray-200'}`}>Current Page</button>
              <button onClick={() => setScope('all')} className={`flex-1 rounded-lg border-2 py-2 font-semibold text-sm ${scope === 'all' ? 'border-violet-600 bg-violet-50' : 'border-gray-200'}`}>All Pages{format === 'pdf' ? ' (1 PDF)' : ' (ZIP)'}</button>
            </div>
          </div>
        )}

        {format !== 'svg' && (
          <div className="mb-4">
            <div className="text-sm font-semibold mb-1.5">Size</div>
            <div className="flex gap-2">
              {([1, 2, 3] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setScale(s)}
                  className={`flex-1 rounded-lg border-2 py-2 font-semibold ${
                    scale === s ? 'border-violet-600 bg-violet-50' : 'border-gray-200'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
            {design && (
              <p className="text-xs text-gray-500 mt-1">
                Output: {design.width * scale} × {design.height * scale} px
              </p>
            )}
          </div>
        )}

        {format === 'png' && (
          <label className="flex items-center gap-2 mb-4 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={transparent}
              onChange={(e) => setTransparent(e.target.checked)}
              className="accent-violet-600 w-4 h-4"
            />
            Transparent background
          </label>
        )}

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

        <button
          onClick={() => void doExport()}
          disabled={busy}
          className="w-full inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold rounded-xl py-3"
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
          {busy ? 'Ban raha hai…' : 'Download'}
        </button>
      </div>
    </div>
  )
}
