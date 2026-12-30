import { create } from 'zustand'
import type { Canvas, FabricObject, Textbox } from 'fabric'
import { newId, type DesignDocument, type DesignPage } from '../types/design'
import { loadCanvasJSON } from '../canvas/engine'
import type {
  LayerListItem,
  SaveStatus,
  SelectedLayerInfo,
  SideTab,
} from '../types/editor'
import { asGuru, ensureMeta, serializeCanvas } from '../canvas/engine'
import { CanvasHistory } from '../canvas/history'
import { makeThumbnail } from '../canvas/export'
import { localRepository } from '../features/projects/localRepository'
import { getImageFilters } from '../canvas/filters'
import type { FabricImage } from 'fabric'

interface EditorState {
  canvas: Canvas | null
  history: CanvasHistory | null
  design: DesignDocument | null
  background: string
  selected: SelectedLayerInfo | null
  layers: LayerListItem[]
  layersVersion: number
  zoom: number
  activeTab: SideTab
  drawerOpen: boolean
  canUndo: boolean
  canRedo: boolean
  saveStatus: SaveStatus
  saveError: string | null
  exportOpen: boolean
  resizeOpen: boolean
  /** AI processing overlay (BG Remove / Magic Layers). */
  processing: { label: string; progress: number | null } | null
  toast: string | null
  activePageIndex: number
  pageLoading: boolean
  safeArea: boolean
  confirmState: { title: string; message: string; confirmLabel: string; resolve: (v: boolean) => void } | null

  setCanvas: (canvas: Canvas | null, history: CanvasHistory | null) => void
  setDesign: (design: DesignDocument | null) => void
  setTitle: (title: string) => void
  setBackground: (color: string) => void
  setZoom: (zoom: number) => void
  setActiveTab: (tab: SideTab) => void
  setDrawerOpen: (open: boolean) => void
  setExportOpen: (open: boolean) => void
  setResizeOpen: (open: boolean) => void
  setProcessing: (p: { label: string; progress: number | null } | null) => void
  showToast: (msg: string) => void
  /** Update design + page dimensions (Magic Resize / template apply). */
  setDesignDimensions: (
    width: number,
    height: number,
    presetId?: string | null,
    background?: string,
  ) => void
  setHistoryFlags: () => void
  refreshSelection: () => void
  refreshLayers: () => void
  /** Record history + schedule autosave after any canvas change. */
  markDirty: (recordHistory?: boolean) => void
  saveNow: () => Promise<void>
  reset: () => void
  captureCurrentPage: () => DesignDocument | null
  switchPage: (index: number) => Promise<void>
  addPage: (mode?: 'blank' | 'duplicate') => Promise<void>
  deletePage: (index: number) => Promise<void>
  movePage: (from: number, to: number) => void
  renamePage: (index: number, name: string) => void
  setSafeArea: (v: boolean) => void
  askConfirm: (title: string, message: string, confirmLabel?: string) => Promise<boolean>
  resolveConfirm: (v: boolean) => void
}

const pageHistories = new Map<string, { undo: string[]; redo: string[] }>()
let autosaveTimer: ReturnType<typeof setTimeout> | null = null

function selectedInfo(canvas: Canvas | null): SelectedLayerInfo | null {
  const obj = canvas?.getActiveObject()
  if (!obj) return null
  ensureMeta(obj)
  const g = asGuru(obj)
  const info: SelectedLayerInfo = {
    id: g.guruId as string,
    name: g.guruName ?? 'Layer',
    type: obj.type ?? 'object',
    visible: obj.visible !== false,
    locked: Boolean(g.guruLocked),
    opacity: obj.opacity ?? 1,
    fill: typeof obj.fill === 'string' ? obj.fill : '#7c3aed',
    stroke: typeof obj.stroke === 'string' ? obj.stroke : '#000000',
    strokeWidth: obj.strokeWidth ?? 0,
  }
  if (obj.type === 'image') {
    info.guruFilters = getImageFilters(obj as FabricImage)
  }
  if (obj.type === 'textbox' || obj.type === 'text' || obj.type === 'i-text') {
    const t = obj as Textbox
    info.text = t.text
    info.fontFamily = t.fontFamily
    info.fontSize = t.fontSize
    info.fontWeight = String(t.fontWeight ?? '400')
    info.fontStyle = t.fontStyle
    info.underline = Boolean(t.underline)
    info.textAlign = t.textAlign
    info.lineHeight = t.lineHeight
    info.charSpacing = t.charSpacing
    info.shadowOn = Boolean(t.shadow)
  }
  info.selectionCount = canvas?.getActiveObjects().length ?? 1
  return info
}

function layerItems(canvas: Canvas | null): LayerListItem[] {
  if (!canvas) return []
  return canvas
    .getObjects()
    .map((obj) => {
      ensureMeta(obj)
      const g = asGuru(obj)
      return {
        id: g.guruId as string,
        name: g.guruName ?? 'Layer',
        type: obj.type ?? 'object',
        visible: obj.visible !== false,
        locked: Boolean(g.guruLocked),
      }
    })
    .reverse() // top layer first, like Canva
}

export const useEditorStore = create<EditorState>((set, get) => ({
  canvas: null,
  history: null,
  design: null,
  background: '#ffffff',
  selected: null,
  layers: [],
  layersVersion: 0,
  zoom: 1,
  activeTab: 'elements',
  drawerOpen: false,
  canUndo: false,
  canRedo: false,
  saveStatus: 'saved',
  saveError: null,
  exportOpen: false,
  resizeOpen: false,
  processing: null,
  toast: null,
  activePageIndex: 0,
  pageLoading: false,
  safeArea: false,
  confirmState: null,

  setCanvas: (canvas, history) => set({ canvas, history }),
  setDesign: (design) => {
    pageHistories.clear()
    if (design && (!design.pages || design.pages.length === 0)) {
      design = { ...design, pages: [{ id: newId(), name: 'Page 1', width: design.width, height: design.height, background: '#ffffff', canvasJSON: null }] }
    }
    set({
      design,
      activePageIndex: 0,
      background: design?.pages[0]?.background ?? '#ffffff',
      saveStatus: 'saved',
      saveError: null,
    })
  },
  setTitle: (title) => {
    const { design } = get()
    if (!design) return
    set({ design: { ...design, title } })
    get().markDirty()
  },
  setBackground: (color) => {
    const { canvas } = get()
    set({ background: color })
    if (canvas) {
      canvas.backgroundColor = color
      canvas.requestRenderAll()
    }
    get().markDirty()
  },
  setZoom: (zoom) => set({ zoom: Math.min(4, Math.max(0.05, zoom)) }),
  setActiveTab: (tab) => set({ activeTab: tab, drawerOpen: true }),
  setDrawerOpen: (open) => set({ drawerOpen: open }),
  setExportOpen: (open) => set({ exportOpen: open }),
  setResizeOpen: (open) => set({ resizeOpen: open }),
  setProcessing: (processing) => set({ processing }),
  showToast: (msg) => {
    set({ toast: msg })
    setTimeout(() => {
      if (get().toast === msg) set({ toast: null })
    }, 3500)
  },
  setDesignDimensions: (width, height, presetId, background) => {
    const { design } = get()
    if (!design) return
    const idx = get().activePageIndex
    const pages = design.pages.map((pg, i) =>
      i === idx ? { ...pg, width, height, ...(background ? { background } : {}) } : pg)
    set({
      design: {
        ...design,
        width,
        height,
        presetId: presetId === undefined ? design.presetId : presetId,
        pages,
      },
      ...(background ? { background } : {}),
    })
  },
  setHistoryFlags: () => {
    const { history } = get()
    set({ canUndo: history?.canUndo ?? false, canRedo: history?.canRedo ?? false })
  },
  refreshSelection: () => set({ selected: selectedInfo(get().canvas) }),
  refreshLayers: () =>
    set((s) => ({
      layers: layerItems(s.canvas),
      layersVersion: s.layersVersion + 1,
    })),

  markDirty: (recordHistory = true) => {
    const { history, saveStatus } = get()
    if (recordHistory) history?.record()
    if (saveStatus !== 'saving') set({ saveStatus: 'unsaved' })
    get().refreshSelection()
    get().refreshLayers()
    if (autosaveTimer) clearTimeout(autosaveTimer)
    autosaveTimer = setTimeout(() => void get().saveNow(), 1500)
  },

  captureCurrentPage: () => {
    const { canvas, design, background, activePageIndex } = get()
    if (!design) return null
    if (!canvas) return design
    const thumb = makeThumbnail(canvas)
    const pages = design.pages.map((pg, i) =>
      i === activePageIndex
        ? { ...pg, width: design.width, height: design.height, background,
            canvasJSON: serializeCanvas(canvas), thumbnail: thumb ?? pg.thumbnail ?? null }
        : pg)
    const updated = { ...design, pages, thumbnail: pages[0]?.thumbnail ?? design.thumbnail }
    set({ design: updated })
    return updated
  },

  switchPage: async (index) => {
    const { canvas, design, history, activePageIndex } = get()
    if (!canvas || !design || index === activePageIndex) return
    if (index < 0 || index >= design.pages.length) return
    const current = design.pages[activePageIndex]
    if (history && current) pageHistories.set(current.id, history.exportStacks())
    const captured = get().captureCurrentPage() ?? design
    const target = captured.pages[index]
    set({ pageLoading: true, activePageIndex: index, background: target.background,
      design: { ...captured, width: target.width, height: target.height } })
    try {
      canvas.discardActiveObject()
      canvas.setDimensions({ width: target.width, height: target.height })
      await loadCanvasJSON(canvas, target.canvasJSON, target.background)
      history?.importStacks(pageHistories.get(target.id) ?? null)
    } finally {
      set({ pageLoading: false })
      get().refreshLayers(); get().refreshSelection(); get().setHistoryFlags()
      get().markDirty(false)
    }
  },

  addPage: async (mode = 'blank') => {
    const captured = get().captureCurrentPage()
    const { design, activePageIndex } = get()
    if (!captured || !design) return
    const src = captured.pages[activePageIndex]
    const page: DesignPage = mode === 'duplicate'
      ? { ...src, id: newId(), name: `${src.name ?? `Page ${activePageIndex + 1}`} copy`,
          canvasJSON: src.canvasJSON ? JSON.parse(JSON.stringify(src.canvasJSON)) as Record<string, unknown> : null }
      : { id: newId(), name: `Page ${captured.pages.length + 1}`, thumbnail: null,
          width: src.width, height: src.height, background: '#ffffff', canvasJSON: null }
    const pages = [...captured.pages]
    pages.splice(activePageIndex + 1, 0, page)
    set({ design: { ...captured, pages } })
    await get().switchPage(activePageIndex + 1)
    get().showToast(mode === 'duplicate' ? 'Page duplicate ho gaya' : 'Naya page add ho gaya')
  },

  deletePage: async (index) => {
    const { design, activePageIndex } = get()
    if (!design || design.pages.length <= 1) { get().showToast('Kam se kam 1 page rehna chahiye'); return }
    const ok = await get().askConfirm('Page delete karein?', `Page ${index + 1} delete ho jayega.`, 'Delete')
    if (!ok) return
    const captured = get().captureCurrentPage() ?? design
    const removed = captured.pages[index]
    pageHistories.delete(removed.id)
    const pages = captured.pages.filter((_, i) => i !== index)
    const nextActive = Math.min(activePageIndex > index ? activePageIndex - 1 : activePageIndex, pages.length - 1)
    set({ design: { ...captured, pages }, activePageIndex: -1 })
    // force reload of (possibly same-position) page
    set({ activePageIndex: nextActive === index ? -1 : nextActive })
    if (index === activePageIndex || nextActive !== activePageIndex) {
      set({ activePageIndex: -1 })
      await get().switchPage(nextActive)
    } else {
      set({ activePageIndex: nextActive })
      get().markDirty(false)
    }
  },

  movePage: (from, to) => {
    const captured = get().captureCurrentPage()
    if (!captured || from === to || to < 0 || to >= captured.pages.length) return
    const pages = [...captured.pages]
    const [moved] = pages.splice(from, 1)
    pages.splice(to, 0, moved)
    const active = get().activePageIndex
    const nextActive = active === from ? to : active > from && active <= to ? active - 1 : active < from && active >= to ? active + 1 : active
    set({ design: { ...captured, pages }, activePageIndex: nextActive })
    get().markDirty(false)
  },

  renamePage: (index, name) => {
    const { design } = get()
    if (!design || !name.trim()) return
    set({ design: { ...design, pages: design.pages.map((pg, i) => i === index ? { ...pg, name: name.trim() } : pg) } })
    get().markDirty(false)
  },

  setSafeArea: (safeArea) => set({ safeArea }),
  askConfirm: (title, message, confirmLabel = 'Haan') =>
    new Promise<boolean>((resolve) => set({ confirmState: { title, message, confirmLabel, resolve } })),
  resolveConfirm: (v) => {
    const c = get().confirmState
    set({ confirmState: null })
    c?.resolve(v)
  },

  saveNow: async () => {
    const { design } = get()
    if (!design) return
    set({ saveStatus: 'saving', saveError: null })
    try {
      const captured = get().captureCurrentPage() ?? design
      const updated: DesignDocument = { ...captured, updatedAt: Date.now() }
      await localRepository.save(updated)
      if (get().design?.id === design.id) set({ design: updated, saveStatus: 'saved' })
    } catch (err) {
      set({ saveStatus: 'error', saveError: err instanceof Error ? err.message : 'Save nahi ho paya' })
    }
  },

  reset: () => {
    if (autosaveTimer) clearTimeout(autosaveTimer)
    set({
      canvas: null,
      history: null,
      design: null,
      selected: null,
      layers: [],
      canUndo: false,
      canRedo: false,
      saveStatus: 'saved',
      saveError: null,
      exportOpen: false,
      resizeOpen: false,
      processing: null,
      toast: null,
      drawerOpen: false,
      activePageIndex: 0,
      pageLoading: false,
      confirmState: null,
    })
    pageHistories.clear()
  },
}))

/** Convenience: active fabric object or null. */
export function activeObject(): FabricObject | null {
  return useEditorStore.getState().canvas?.getActiveObject() ?? null
}
