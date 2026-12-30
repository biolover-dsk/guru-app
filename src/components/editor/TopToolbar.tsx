import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, CloudUpload, Download, Frame, Loader2, Redo2, Scaling, TriangleAlert, Undo2 } from 'lucide-react'
import { useEditorStore } from '../../store/useEditorStore'

export default function TopToolbar() {
  const navigate = useNavigate()
  const design = useEditorStore((s) => s.design)
  const setTitle = useEditorStore((s) => s.setTitle)
  const canUndo = useEditorStore((s) => s.canUndo)
  const canRedo = useEditorStore((s) => s.canRedo)
  const saveStatus = useEditorStore((s) => s.saveStatus)
  const saveError = useEditorStore((s) => s.saveError)
  const setExportOpen = useEditorStore((s) => s.setExportOpen)
  const setResizeOpen = useEditorStore((s) => s.setResizeOpen)
  const safeArea = useEditorStore((s) => s.safeArea)
  const setSafeArea = useEditorStore((s) => s.setSafeArea)

  const undo = () => {
    const s = useEditorStore.getState()
    void s.history?.undo(s.background).then(() => s.markDirty(false))
  }
  const redo = () => {
    const s = useEditorStore.getState()
    void s.history?.redo(s.background).then(() => s.markDirty(false))
  }

  return (
    <header className="flex items-center gap-2 bg-white border-b px-3 py-2 z-20 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <button
        aria-label="Back to dashboard"
        className="p-2 rounded-lg hover:bg-violet-50"
        onClick={() => {
          void useEditorStore.getState().saveNow().then(() => navigate('/'))
        }}
      >
        <ArrowLeft size={20} />
      </button>
      <div className="hidden sm:flex w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white items-center justify-center font-black">
        G
      </div>
      <input
        value={design?.title ?? ''}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Design ka naam"
        className="min-w-0 flex-1 sm:flex-none sm:w-56 font-semibold bg-transparent outline-none rounded px-2 py-1 hover:bg-gray-50 focus:bg-violet-50"
      />
      <span
        className="hidden md:inline-flex items-center gap-1 text-xs text-gray-500"
        title={saveError ?? undefined}
      >
        {saveStatus === 'saved' && (<><Check size={14} className="text-emerald-600" /> Saved</>)}
        {saveStatus === 'saving' && (<><Loader2 size={14} className="animate-spin" /> Saving…</>)}
        {saveStatus === 'unsaved' && (<><CloudUpload size={14} /> Unsaved</>)}
        {saveStatus === 'error' && (
          <span className="text-red-600 inline-flex items-center gap-1">
            <TriangleAlert size={14} /> {saveError ?? 'Save error'}
          </span>
        )}
      </span>
      <div className="flex-1" />
      <button aria-label="Undo" disabled={!canUndo} onClick={undo} className="p-2 rounded-lg hover:bg-violet-50 disabled:opacity-30">
        <Undo2 size={19} />
      </button>
      <button aria-label="Redo" disabled={!canRedo} onClick={redo} className="p-2 rounded-lg hover:bg-violet-50 disabled:opacity-30">
        <Redo2 size={19} />
      </button>
      <button aria-label="Safe area margin" title="Safe-area margin (export me nahi aata)"
        onClick={() => setSafeArea(!safeArea)}
        className={`p-2 rounded-lg ${safeArea ? 'bg-violet-100 text-violet-800' : 'hover:bg-violet-50'}`}>
        <Frame size={19} />
      </button>
      <button
        onClick={() => setResizeOpen(true)}
        className="inline-flex items-center gap-1.5 border-2 border-violet-200 hover:border-violet-500 hover:bg-violet-50 text-violet-800 font-semibold rounded-lg px-3 py-2 text-sm"
      >
        <Scaling size={16} /> <span className="hidden sm:inline">Resize</span>
      </button>
      <button
        onClick={() => setExportOpen(true)}
        className="inline-flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg px-3 sm:px-4 py-2 text-sm"
      >
        <Download size={16} /> <span className="hidden sm:inline">Download</span>
      </button>
    </header>
  )
}
