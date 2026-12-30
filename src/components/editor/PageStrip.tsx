import { useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, LayoutGrid, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEditorStore } from '../../store/useEditorStore'

export default function PageStrip() {
  const design = useEditorStore((s) => s.design)
  const active = useEditorStore((s) => s.activePageIndex)
  const [grid, setGrid] = useState(false)
  const [renaming, setRenaming] = useState<number | null>(null)
  const [renameText, setRenameText] = useState('')
  if (!design) return null
  const st = useEditorStore.getState

  const thumb = (i: number, big = false) => {
    const page = design.pages[i]
    return (
      <button
        key={page.id}
        onClick={() => { void st().switchPage(i); setGrid(false) }}
        className={`relative shrink-0 rounded-lg overflow-hidden border-2 bg-white ${i === active ? 'border-violet-600 ring-2 ring-violet-200' : 'border-gray-200 hover:border-violet-300'}`}
        style={{ width: big ? 150 : 64, height: big ? 110 : 48 }}
        title={page.name ?? `Page ${i + 1}`}
      >
        {page.thumbnail
          ? <img src={page.thumbnail} alt="" className="w-full h-full object-contain" style={{ background: page.background }} />
          : <span className="w-full h-full flex items-center justify-center text-[10px] text-gray-400" style={{ background: page.background }}>Page {i + 1}</span>}
        <span className="absolute bottom-0 left-0 bg-black/55 text-white text-[10px] px-1.5 py-0.5 rounded-tr-md max-w-full truncate">
          {i + 1}. {page.name ?? `Page ${i + 1}`}
        </span>
      </button>
    )
  }

  const actions = (i: number) => (
    <div className="flex items-center gap-0.5">
      <button aria-label="Move left" disabled={i === 0} className="p-1 rounded hover:bg-violet-50 disabled:opacity-30" onClick={() => st().movePage(i, i - 1)}><ChevronLeft size={15} /></button>
      <button aria-label="Move right" disabled={i === design.pages.length - 1} className="p-1 rounded hover:bg-violet-50 disabled:opacity-30" onClick={() => st().movePage(i, i + 1)}><ChevronRight size={15} /></button>
      <button aria-label="Duplicate page" className="p-1 rounded hover:bg-violet-50" onClick={() => { void st().switchPage(i).then(() => st().addPage('duplicate')) }}><Copy size={14} /></button>
      <button aria-label="Rename page" className="p-1 rounded hover:bg-violet-50" onClick={() => { setRenaming(i); setRenameText(design.pages[i].name ?? `Page ${i + 1}`) }}><Pencil size={14} /></button>
      <button aria-label="Delete page" disabled={design.pages.length <= 1} className="p-1 rounded hover:bg-red-50 text-red-600 disabled:opacity-30" onClick={() => void st().deletePage(i)}><Trash2 size={14} /></button>
    </div>
  )

  return (
    <>
      <div className="bg-white border-t px-2 py-1.5 flex items-center gap-2 overflow-x-auto shrink-0 z-10">
        <span className="text-xs font-bold text-gray-500 shrink-0">Pages ({design.pages.length})</span>
        {design.pages.map((_, i) => thumb(i))}
        <button onClick={() => void st().addPage('blank')} className="shrink-0 inline-flex items-center gap-1 border-2 border-dashed border-violet-300 text-violet-700 font-semibold text-xs rounded-lg px-2.5 h-12 hover:bg-violet-50">
          <Plus size={15} /> Add Page
        </button>
        <div className="shrink-0">{actions(active)}</div>
        <button onClick={() => setGrid(true)} className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold rounded-lg px-2 py-2 hover:bg-violet-50">
          <LayoutGrid size={15} /> Grid
        </button>
      </div>
      {renaming !== null && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setRenaming(null)}>
          <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-3">Page ka naam</h3>
            <input autoFocus value={renameText} onChange={(e) => setRenameText(e.target.value)} className="w-full border rounded-lg px-3 py-2 mb-4" />
            <div className="flex gap-2">
              <button onClick={() => setRenaming(null)} className="flex-1 border-2 border-gray-200 font-semibold rounded-xl py-2.5 text-sm">Cancel</button>
              <button onClick={() => { st().renamePage(renaming, renameText); setRenaming(null) }} className="flex-1 bg-violet-600 text-white font-bold rounded-xl py-2.5 text-sm">Save</button>
            </div>
          </div>
        </div>
      )}
      {grid && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setGrid(false)}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-2xl max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg">Saare Pages ({design.pages.length})</h2>
              <button aria-label="Close" onClick={() => setGrid(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={20} /></button>
            </div>
            <div className="flex flex-wrap gap-4">
              {design.pages.map((page, i) => (
                <div key={page.id} className="flex flex-col items-center gap-1">
                  {thumb(i, true)}
                  {actions(i)}
                </div>
              ))}
              <button onClick={() => void st().addPage('blank')} className="w-[150px] h-[110px] border-2 border-dashed border-violet-300 rounded-lg text-violet-700 font-semibold inline-flex flex-col items-center justify-center gap-1 hover:bg-violet-50">
                <Plus size={22} /> Add Page
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
