import { useEffect, useRef, useState } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import type { DesignDocument } from '../../types/design'
import {
  createCanvas,
  disposeCanvas,
  loadCanvasJSON,
} from '../../canvas/engine'
import { CanvasHistory } from '../../canvas/history'
import { attachSnapping } from '../../canvas/snapping'
import { copySelection, deleteObject, duplicateObject, groupSelection, pasteClipboard, ungroupSelection } from '../../canvas/objects'
import { useEditorStore } from '../../store/useEditorStore'

export default function CanvasStage({ design }: { design: DesignDocument }) {
  const canvasElRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const fitZoomRef = useRef(1)
  const manualZoomRef = useRef(false)
  const zoom = useEditorStore((s) => s.zoom)
  const safeArea = useEditorStore((s) => s.safeArea)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const panRef = useRef<{ startX: number; startY: number; scrollL: number; scrollT: number } | null>(null)
  const spaceRef = useRef(false)
  const setZoom = useEditorStore((s) => s.setZoom)
  // Live dimensions from the store so Magic Resize / templates re-layout.
  const designWidth = useEditorStore((s) => s.design?.width ?? design.width)
  const designHeight = useEditorStore((s) => s.design?.height ?? design.height)

  // Init fabric canvas once per design
  useEffect(() => {
    const el = canvasElRef.current
    if (!el) return
    const page = design.pages[0]
    const canvas = createCanvas(el, design.width, design.height, page.background)
    const history = new CanvasHistory(canvas)
    const store = useEditorStore.getState()
    store.setCanvas(canvas, history)
    history.onChange = () => useEditorStore.getState().setHistoryFlags()
    history.onRestoreSize = (w, h, bg) =>
      useEditorStore.getState().setDesignDimensions(w, h, undefined, bg)
    const detachSnap = attachSnapping(canvas)

    let loading = true
    const onSelection = () => useEditorStore.getState().refreshSelection()
    const onChange = () => {
      if (loading || history.isRestoring || useEditorStore.getState().pageLoading) {
        useEditorStore.getState().refreshLayers()
        useEditorStore.getState().refreshSelection()
        return
      }
      useEditorStore.getState().markDirty()
    }
    canvas.on('selection:created', onSelection)
    canvas.on('selection:updated', onSelection)
    canvas.on('selection:cleared', onSelection)
    canvas.on('object:added', onChange)
    canvas.on('object:removed', onChange)
    canvas.on('object:modified', onChange)
    canvas.on('text:changed', onChange)

    void (async () => {
      await loadCanvasJSON(canvas, page.canvasJSON, page.background)
      history.reset()
      loading = false
      useEditorStore.getState().refreshLayers()
      useEditorStore.getState().refreshSelection()
    })()

    return () => {
      // Flush any pending autosave before the canvas is disposed
      // (serialization inside saveNow runs synchronously).
      void useEditorStore.getState().saveNow()
      detachSnap()
      history.dispose()
      disposeCanvas(canvas)
      useEditorStore.getState().setCanvas(null, null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design.id])

  // Fit-to-screen zoom via ResizeObserver
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const apply = () => {
      const { width, height } = container.getBoundingClientRect()
      if (!width || !height) return
      const fit = Math.min(
        (width - 48) / designWidth,
        (height - 48) / designHeight,
        1,
      )
      fitZoomRef.current = Math.max(fit, 0.05)
      if (!manualZoomRef.current) setZoom(fitZoomRef.current)
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(container)
    return () => ro.disconnect()
  }, [designWidth, designHeight, setZoom])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      )
        return
      const store = useEditorStore.getState()
      const canvas = store.canvas
      if (!canvas) return
      const active = canvas.getActiveObject() as
        | (ReturnType<typeof canvas.getActiveObject> & { isEditing?: boolean })
        | null
      if (active?.isEditing) return

      const mod = e.ctrlKey || e.metaKey
      if ((e.key === 'Delete' || e.key === 'Backspace') && active) {
        e.preventDefault()
        deleteObject(canvas, active)
      } else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        void store.history?.undo(store.background).then(() => store.markDirty(false))
      } else if (
        mod &&
        (e.key.toLowerCase() === 'y' ||
          (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault()
        void store.history?.redo(store.background).then(() => store.markDirty(false))
      } else if (mod && e.key.toLowerCase() === 'd' && active) {
        e.preventDefault()
        void duplicateObject(canvas, active)
      } else if (mod && e.key.toLowerCase() === 'c' && active) {
        if (copySelection(canvas)) store.showToast('Copy ho gaya — kisi bhi page par Ctrl+V')
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        void pasteClipboard(canvas).then((ok) => { if (ok) store.markDirty() })
      } else if (mod && e.key.toLowerCase() === 'g' && !e.shiftKey) {
        e.preventDefault(); groupSelection(canvas); store.markDirty()
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault(); ungroupSelection(canvas); store.markDirty()
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void store.saveNow()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.code === 'Space') spaceRef.current = true }
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') spaceRef.current = false }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  const zoomBy = (factor: number) => {
    manualZoomRef.current = true
    setZoom(zoom * factor)
  }
  const fit = () => {
    manualZoomRef.current = false
    setZoom(fitZoomRef.current)
  }

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={containerRef}
        className="absolute inset-0 overflow-auto bg-[#eceaf4]"
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault()
            manualZoomRef.current = true
            setZoom(useEditorStore.getState().zoom * (e.deltaY < 0 ? 1.1 : 0.9))
          }
        }}
        onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }) }}
        onMouseDown={(e) => {
          setMenu(null)
          if (spaceRef.current || e.button === 1) {
            const el = containerRef.current
            if (el) panRef.current = { startX: e.clientX, startY: e.clientY, scrollL: el.scrollLeft, scrollT: el.scrollTop }
            e.preventDefault(); return
          }
          if (e.target === e.currentTarget) {
            const canvas = useEditorStore.getState().canvas
            canvas?.discardActiveObject()
            canvas?.requestRenderAll()
          }
        }}
        onMouseMove={(e) => {
          const pan = panRef.current, el = containerRef.current
          if (pan && el) { el.scrollLeft = pan.scrollL - (e.clientX - pan.startX); el.scrollTop = pan.scrollT - (e.clientY - pan.startY) }
        }}
        onMouseUp={() => { panRef.current = null }}
      >
        <div
          className="mx-auto my-6 relative shadow-xl"
          style={{
            width: designWidth * zoom,
            height: designHeight * zoom,
          }}
        >
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              width: designWidth,
              height: designHeight,
            }}
          >
            <canvas ref={canvasElRef} />
            {safeArea && (
              <div className="absolute pointer-events-none border-2 border-dashed border-fuchsia-500/70"
                style={{ left: designWidth * 0.05, top: designHeight * 0.05, width: designWidth * 0.9, height: designHeight * 0.9 }} />
            )}
          </div>
        </div>
      </div>

      {menu && (
        <div className="fixed z-50 bg-white rounded-xl shadow-2xl border py-1 w-48 text-sm" style={{ left: menu.x, top: menu.y }}>
          {([
            ['Copy (Ctrl+C)', () => { const c = useEditorStore.getState().canvas; if (c) copySelection(c) }],
            ['Paste (Ctrl+V)', () => { const c = useEditorStore.getState().canvas; if (c) void pasteClipboard(c).then(() => useEditorStore.getState().markDirty()) }],
            ['Duplicate (Ctrl+D)', () => { const c = useEditorStore.getState().canvas; const o = c?.getActiveObject(); if (c && o) void duplicateObject(c, o) }],
            ['Group (Ctrl+G)', () => { const c = useEditorStore.getState().canvas; if (c) { groupSelection(c); useEditorStore.getState().markDirty() } }],
            ['Ungroup (Ctrl+Shift+G)', () => { const c = useEditorStore.getState().canvas; if (c) { ungroupSelection(c); useEditorStore.getState().markDirty() } }],
            ['Delete', () => { const c = useEditorStore.getState().canvas; const o = c?.getActiveObject(); if (c && o) deleteObject(c, o) }],
          ] as [string, () => void][]).map(([label, fn]) => (
            <button key={label} className="w-full text-left px-3 py-2 hover:bg-violet-50" onClick={() => { fn(); setMenu(null) }}>{label}</button>
          ))}
        </div>
      )}
      <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-white rounded-full shadow px-2 py-1 text-sm">
        <button aria-label="Zoom out" className="p-1.5 hover:text-violet-700" onClick={() => zoomBy(0.85)}>
          <Minus size={16} />
        </button>
        <span className="w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <button aria-label="Zoom in" className="p-1.5 hover:text-violet-700" onClick={() => zoomBy(1.18)}>
          <Plus size={16} />
        </button>
        <button aria-label="Fit to screen" className="p-1.5 hover:text-violet-700" onClick={fit}>
          <Maximize size={16} />
        </button>
      </div>
    </div>
  )
}
