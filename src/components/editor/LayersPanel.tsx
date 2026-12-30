import { ChevronDown, ChevronUp, Eye, EyeOff, Image as ImageIcon, Lock, LockOpen, Shapes, Type } from 'lucide-react'
import { useEditorStore } from '../../store/useEditorStore'
import { findObject } from '../../canvas/engine'
import { bringForward, selectById, sendBackward, setLocked, setVisible } from '../../canvas/objects'

function iconFor(type: string) {
  if (type === 'textbox' || type === 'text' || type === 'i-text') return <Type size={16} />
  if (type === 'image') return <ImageIcon size={16} />
  return <Shapes size={16} />
}

export default function LayersPanel() {
  const layers = useEditorStore((s) => s.layers)
  const selected = useEditorStore((s) => s.selected)

  const act = (id: string, fn: (canvas: NonNullable<ReturnType<typeof useEditorStore.getState>['canvas']>, obj: NonNullable<ReturnType<typeof findObject>>) => void) => {
    const { canvas } = useEditorStore.getState()
    if (!canvas) return
    const obj = findObject(canvas, id)
    if (obj) {
      fn(canvas, obj)
      useEditorStore.getState().markDirty()
    }
  }

  if (!layers.length) {
    return <p className="text-sm text-gray-500 p-3">Abhi koi layer nahi hai. Text, shape ya photo add karo.</p>
  }

  return (
    <ul className="flex flex-col gap-1">
      {layers.map((layer) => (
        <li
          key={layer.id}
          className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm cursor-pointer ${
            selected?.id === layer.id ? 'bg-violet-100 text-violet-900' : 'hover:bg-gray-50'
          }`}
          onClick={() => {
            const { canvas } = useEditorStore.getState()
            if (canvas) {
              selectById(canvas, layer.id)
              useEditorStore.getState().refreshSelection()
            }
          }}
        >
          <span className="text-gray-500">{iconFor(layer.type)}</span>
          <span className={`flex-1 truncate ${layer.visible ? '' : 'opacity-40 line-through'}`}>
            {layer.name}
          </span>
          <button aria-label="Bring forward" className="p-1 hover:text-violet-700" onClick={(e) => { e.stopPropagation(); act(layer.id, bringForward) }}>
            <ChevronUp size={15} />
          </button>
          <button aria-label="Send backward" className="p-1 hover:text-violet-700" onClick={(e) => { e.stopPropagation(); act(layer.id, sendBackward) }}>
            <ChevronDown size={15} />
          </button>
          <button
            aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
            className="p-1 hover:text-violet-700"
            onClick={(e) => { e.stopPropagation(); act(layer.id, (c, o) => setVisible(c, o, !layer.visible)) }}
          >
            {layer.visible ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>
          <button
            aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
            className="p-1 hover:text-violet-700"
            onClick={(e) => { e.stopPropagation(); act(layer.id, (c, o) => setLocked(c, o, !layer.locked)) }}
          >
            {layer.locked ? <Lock size={15} /> : <LockOpen size={15} />}
          </button>
        </li>
      ))}
    </ul>
  )
}
