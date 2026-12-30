import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { DesignDocument } from '../types/design'
import { localRepository } from '../features/projects/localRepository'
import { useEditorStore } from '../store/useEditorStore'
import CanvasStage from '../components/editor/CanvasStage'
import TopToolbar from '../components/editor/TopToolbar'
import ToolRail from '../components/editor/ToolRail'
import InspectorBar from '../components/editor/InspectorBar'
import ExportModal from '../components/editor/ExportModal'
import MagicResizeModal from '../components/editor/MagicResizeModal'
import PageStrip from '../components/editor/PageStrip'
import ConfirmModal from '../components/ui/ConfirmModal'
import { Loader2 } from 'lucide-react'

function ProcessingOverlay() {
  const processing = useEditorStore((s) => s.processing)
  const toast = useEditorStore((s) => s.toast)
  return (
    <>
      {processing && (
        <div className="fixed inset-0 z-[60] bg-black/45 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl px-6 py-5 w-full max-w-xs text-center shadow-2xl">
            <Loader2 size={34} className="animate-spin text-violet-600 mx-auto mb-3" />
            <p className="font-semibold text-sm mb-2">
              {processing.label}
              {processing.progress !== null && ` ${processing.progress}%`}
            </p>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-violet-600 transition-all"
                style={{ width: `${processing.progress ?? 30}%` }}
              />
            </div>
          </div>
        </div>
      )}
      {toast && !processing && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-[60] bg-gray-900 text-white text-sm font-medium rounded-full px-4 py-2.5 shadow-2xl max-w-[92vw] text-center">
          {toast}
        </div>
      )}
    </>
  )
}

export default function EditorPage() {
  const { id } = useParams<{ id: string }>()
  const [design, setDesign] = useState<DesignDocument | null>(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const found = id ? await localRepository.get(id) : null
      if (cancelled) return
      if (!found) {
        setNotFound(true)
        return
      }
      useEditorStore.getState().setDesign(found)
      setDesign(found)
    })()
    return () => {
      cancelled = true
      void useEditorStore.getState().saveNow()
      useEditorStore.getState().reset()
    }
  }, [id])

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg font-bold">Ye design nahi mila</p>
        <p className="text-gray-500 text-sm">Shayad delete ho gaya hai.</p>
        <Link to="/" className="bg-violet-600 text-white font-semibold rounded-lg px-4 py-2">
          Dashboard par jao
        </Link>
      </div>
    )
  }

  if (!design) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Design khul raha hai…
      </div>
    )
  }

  return (
    <div className="h-dvh flex flex-col overflow-hidden">
      <TopToolbar />
      <InspectorBar />
      <div className="flex-1 flex min-h-0">
        <ToolRail />
        <div className="flex-1 flex flex-col min-w-0 min-h-0 pb-16 md:pb-0">
          <CanvasStage design={design} />
          <PageStrip />
        </div>
      </div>
      <ConfirmModal />
      <ExportModal />
      <MagicResizeModal />
      <ProcessingOverlay />
    </div>
  )
}
