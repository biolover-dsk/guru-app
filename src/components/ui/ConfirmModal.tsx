import { useEditorStore } from '../../store/useEditorStore'

export default function ConfirmModal() {
  const c = useEditorStore((s) => s.confirmState)
  const resolve = useEditorStore((s) => s.resolveConfirm)
  if (!c) return null
  return (
    <div className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => resolve(false)}>
      <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-bold text-lg mb-1">{c.title}</h3>
        <p className="text-sm text-gray-600 mb-4">{c.message}</p>
        <div className="flex gap-2">
          <button onClick={() => resolve(false)} className="flex-1 border-2 border-gray-200 font-semibold rounded-xl py-2.5 text-sm">Cancel</button>
          <button onClick={() => resolve(true)} className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl py-2.5 text-sm">{c.confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
