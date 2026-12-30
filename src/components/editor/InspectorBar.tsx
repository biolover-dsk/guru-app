import { useState } from 'react'
import type { FabricImage } from 'fabric'
import {
  AlignCenter, AlignLeft, AlignRight, Bold, BringToFront, Copy, Eraser,
  Italic, Layers, Lock, LockOpen, SendToBack, SlidersHorizontal, Trash2,
  Underline,
} from 'lucide-react'
import ImageAdjustPanel from './ImageAdjustPanel'
import MagicLayersModal from './MagicLayersModal'
import { removeImageBackground } from '../../features/ai/bgRemover'
import { activeObject, useEditorStore } from '../../store/useEditorStore'
import {
  alignSelection, bringForward, deleteObject, duplicateObject, groupSelection,
  sendBackward, setLocked, textShadow, ungroupSelection, type AlignMode,
} from '../../canvas/objects'

export const FONT_FAMILIES = [
  'Inter', 'Poppins', 'Playfair Display', 'Montserrat', 'Roboto', 'Caveat',
]

const btn = 'p-1.5 rounded-lg hover:bg-violet-50 disabled:opacity-30'
const btnActive = 'p-1.5 rounded-lg bg-violet-100 text-violet-800'

export default function InspectorBar() {
  const selected = useEditorStore((s) => s.selected)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [magicOpen, setMagicOpen] = useState(false)
  if (!selected) return null

  const isImage = selected.type === 'image'

  const doRemoveBg = async () => {
    const store = useEditorStore.getState()
    const canvas = store.canvas
    const obj = activeObject()
    if (!canvas || !obj || obj.type !== 'image') return
    store.history?.record(true)
    store.setProcessing({ label: 'Background hataya ja raha hai…', progress: null })
    try {
      await removeImageBackground(canvas, obj as FabricImage, (label, progress) =>
        useEditorStore.getState().setProcessing({ label, progress }),
      )
      store.markDirty()
      store.showToast('Background hat gaya ✨')
    } catch (err) {
      store.showToast(
        err instanceof Error
          ? err.message
          : 'BG Remove chal nahi paya. Pehli baar internet chahiye (AI model download).',
      )
    } finally {
      store.setProcessing(null)
    }
  }

  const isText = selected.type === 'textbox' || selected.type === 'text' || selected.type === 'i-text'

  const update = (props: Record<string, unknown>) => {
    const canvas = useEditorStore.getState().canvas
    const obj = activeObject()
    if (!canvas || !obj) return
    obj.set(props)
    obj.setCoords()
    canvas.requestRenderAll()
    useEditorStore.getState().markDirty()
  }

  const act = (fn: () => void) => {
    fn()
    useEditorStore.getState().markDirty()
  }

  return (
    <>
    <div className="relative bg-white border-b px-3 py-1.5 flex items-center gap-2 overflow-x-auto whitespace-nowrap text-sm z-10">
      <span className="font-semibold text-gray-600 hidden lg:inline">{selected.name}</span>

      {isImage && (
        <>
          <button
            onClick={() => setAdjustOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold ${
              adjustOpen ? 'bg-violet-100 text-violet-800' : 'hover:bg-violet-50'
            }`}
          >
            <SlidersHorizontal size={16} /> Adjust
          </button>
          <button
            onClick={() => void doRemoveBg()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold hover:bg-violet-50"
          >
            <Eraser size={16} /> Remove BG
          </button>
          <button
            onClick={() => setMagicOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white hover:opacity-90"
          >
            <Layers size={16} /> Magic Layers
          </button>
          <div className="w-px h-6 bg-gray-200 mx-1" />
        </>
      )}

      {isText && (
        <>
          <select
            aria-label="Font"
            value={selected.fontFamily ?? 'Inter'}
            onChange={(e) => update({ fontFamily: e.target.value })}
            className="border rounded-lg px-2 py-1.5 bg-white"
            style={{ fontFamily: selected.fontFamily }}
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
            ))}
          </select>
          <input
            aria-label="Font size"
            type="number"
            min={6}
            max={500}
            value={Math.round(selected.fontSize ?? 32)}
            onChange={(e) => update({ fontSize: Math.max(6, Number(e.target.value) || 6) })}
            className="w-16 border rounded-lg px-2 py-1.5"
          />
          <button aria-label="Bold" className={Number(selected.fontWeight) >= 700 || selected.fontWeight === 'bold' ? btnActive : btn}
            onClick={() => update({ fontWeight: Number(selected.fontWeight) >= 700 ? '400' : '700' })}>
            <Bold size={17} />
          </button>
          <button aria-label="Italic" className={selected.fontStyle === 'italic' ? btnActive : btn}
            onClick={() => update({ fontStyle: selected.fontStyle === 'italic' ? 'normal' : 'italic' })}>
            <Italic size={17} />
          </button>
          <button aria-label="Underline" className={selected.underline ? btnActive : btn}
            onClick={() => update({ underline: !selected.underline })}>
            <Underline size={17} />
          </button>
          {(
            [
              ['left', AlignLeft],
              ['center', AlignCenter],
              ['right', AlignRight],
            ] as const
          ).map(([align, Icon]) => (
            <button key={align} aria-label={`Align ${align}`}
              className={selected.textAlign === align ? btnActive : btn}
              onClick={() => update({ textAlign: align })}>
              <Icon size={17} />
            </button>
          ))}
          <label className="inline-flex items-center gap-1" title="Text color">
            <span className="text-xs text-gray-500">Color</span>
            <input type="color" value={selected.fill} onChange={(e) => update({ fill: e.target.value })}
              className="w-8 h-8 rounded cursor-pointer border p-0.5" />
          </label>
        </>
      )}

      {!isText && selected.type !== 'image' && (
        <>
          <label className="inline-flex items-center gap-1" title="Fill color">
            <span className="text-xs text-gray-500">Fill</span>
            <input type="color" value={selected.fill} onChange={(e) => update({ fill: e.target.value })}
              className="w-8 h-8 rounded cursor-pointer border p-0.5" />
          </label>
          <label className="inline-flex items-center gap-1" title="Border color">
            <span className="text-xs text-gray-500">Border</span>
            <input type="color" value={selected.stroke} onChange={(e) => update({ stroke: e.target.value, strokeWidth: Math.max(selected.strokeWidth, 2) })}
              className="w-8 h-8 rounded cursor-pointer border p-0.5" />
          </label>
          <input aria-label="Border width" type="range" min={0} max={40} value={selected.strokeWidth}
            onChange={(e) => update({ strokeWidth: Number(e.target.value) })}
            className="w-20 accent-violet-600" />
        </>
      )}

      {isText && (
        <>
          <label className="inline-flex items-center gap-1" title="Line height">
            <span className="text-xs text-gray-500">Line</span>
            <input aria-label="Line height" type="range" min={80} max={220} value={Math.round((selected.lineHeight ?? 1.16) * 100)}
              onChange={(e) => update({ lineHeight: Number(e.target.value) / 100 })} className="w-16 accent-violet-600" />
          </label>
          <label className="inline-flex items-center gap-1" title="Letter spacing">
            <span className="text-xs text-gray-500">Spacing</span>
            <input aria-label="Letter spacing" type="range" min={-50} max={600} value={selected.charSpacing ?? 0}
              onChange={(e) => update({ charSpacing: Number(e.target.value) })} className="w-16 accent-violet-600" />
          </label>
          <button className={btn} title="UPPERCASE / lowercase" onClick={() => {
            const t = selected.text ?? ''
            update({ text: t === t.toUpperCase() ? t.toLowerCase() : t.toUpperCase() })
          }}><span className="font-bold text-xs">AA</span></button>
          <button className={selected.shadowOn ? btnActive : btn} title="Text shadow"
            onClick={() => update({ shadow: textShadow(!selected.shadowOn) })}>
            <span className="font-bold text-xs" style={{ textShadow: '2px 2px 2px rgba(0,0,0,.4)' }}>S</span>
          </button>
        </>
      )}

      {(selected.selectionCount ?? 1) > 1 && (
        <>
          <span className="text-xs font-semibold text-violet-700">{selected.selectionCount} selected</span>
          {(['left','center','right','top','middle','bottom'] as AlignMode[]).map((m) => (
            <button key={m} className={btn} title={`Align ${m}`} onClick={() => act(() => {
              const canvas = useEditorStore.getState().canvas
              if (canvas) alignSelection(canvas, m)
            })}><span className="text-[11px] font-bold capitalize">{m.slice(0,4)}</span></button>
          ))}
          <button className={btn} title="Group (Ctrl+G)" onClick={() => act(() => {
            const canvas = useEditorStore.getState().canvas
            if (canvas) groupSelection(canvas)
          })}><span className="text-[11px] font-bold">Group</span></button>
        </>
      )}
      {selected.type === 'group' && (
        <button className={btn} title="Ungroup (Ctrl+Shift+G)" onClick={() => act(() => {
          const canvas = useEditorStore.getState().canvas
          if (canvas) ungroupSelection(canvas)
        })}><span className="text-[11px] font-bold">Ungroup</span></button>
      )}

      <label className="inline-flex items-center gap-1" title="Opacity">
        <span className="text-xs text-gray-500">Opacity</span>
        <input aria-label="Opacity" type="range" min={5} max={100} value={Math.round(selected.opacity * 100)}
          onChange={(e) => update({ opacity: Number(e.target.value) / 100 })}
          className="w-20 accent-violet-600" />
      </label>

      <div className="w-px h-6 bg-gray-200 mx-1" />
      <button aria-label="Duplicate" className={btn} title="Duplicate (Ctrl+D)"
        onClick={() => {
          const canvas = useEditorStore.getState().canvas
          const obj = activeObject()
          if (canvas && obj) void duplicateObject(canvas, obj)
        }}>
        <Copy size={17} />
      </button>
      <button aria-label={selected.locked ? 'Unlock' : 'Lock'} className={selected.locked ? btnActive : btn}
        onClick={() => act(() => {
          const canvas = useEditorStore.getState().canvas
          const obj = activeObject()
          if (canvas && obj) setLocked(canvas, obj, !selected.locked)
        })}>
        {selected.locked ? <Lock size={17} /> : <LockOpen size={17} />}
      </button>
      <button aria-label="Bring forward" className={btn} title="Bring forward"
        onClick={() => act(() => {
          const canvas = useEditorStore.getState().canvas
          const obj = activeObject()
          if (canvas && obj) bringForward(canvas, obj)
        })}>
        <BringToFront size={17} />
      </button>
      <button aria-label="Send backward" className={btn} title="Send backward"
        onClick={() => act(() => {
          const canvas = useEditorStore.getState().canvas
          const obj = activeObject()
          if (canvas && obj) sendBackward(canvas, obj)
        })}>
        <SendToBack size={17} />
      </button>
      <button aria-label="Delete" className={`${btn} text-red-600 hover:bg-red-50`} title="Delete"
        onClick={() => {
          const canvas = useEditorStore.getState().canvas
          const obj = activeObject()
          if (canvas && obj) deleteObject(canvas, obj)
        }}>
        <Trash2 size={17} />
      </button>
    </div>
    {adjustOpen && isImage && (
      <ImageAdjustPanel onClose={() => setAdjustOpen(false)} />
    )}
    <MagicLayersModal open={magicOpen} onClose={() => setMagicOpen(false)} />
    </>
  )
}
