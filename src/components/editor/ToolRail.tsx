import { useState } from 'react'
import {
  Image as ImageIcon, Layers, LayoutTemplate, Loader2, Palette, Shapes, Type, X,
} from 'lucide-react'
import {
  GURU_TEMPLATES,
  applyTemplateToCanvas,
  type GuruTemplate,
} from '../../canvas/templates'
import { TemplatePreview } from '../../pages/TemplatesPage'
import type { SideTab } from '../../types/editor'
import { useEditorStore } from '../../store/useEditorStore'
import {
  ICON_PACK, addBodyText, addHeading, addIcon, addImageFromDataUrl, addPolygon,
  addShape, addSubheading, type ShapeKind,
} from '../../canvas/objects'
import { pickImage } from '../../platform/pickImage'
import LayersPanel from './LayersPanel'

const TABS: { id: SideTab; label: string; icon: typeof Shapes }[] = [
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'elements', label: 'Elements', icon: Shapes },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'uploads', label: 'Uploads', icon: ImageIcon },
  { id: 'background', label: 'Background', icon: Palette },
  { id: 'layers', label: 'Layers', icon: Layers },
]

const SHAPES: { kind: ShapeKind; label: string; preview: string }[] = [
  { kind: 'rect', label: 'Rectangle', preview: 'bg-violet-500 rounded-sm w-12 h-9' },
  { kind: 'roundedRect', label: 'Rounded', preview: 'bg-fuchsia-500 rounded-xl w-12 h-9' },
  { kind: 'circle', label: 'Circle', preview: 'bg-teal-500 rounded-full w-10 h-10' },
  { kind: 'triangle', label: 'Triangle', preview: 'w-0 h-0 border-l-[22px] border-r-[22px] border-b-[38px] border-l-transparent border-r-transparent border-b-orange-500' },
  { kind: 'line', label: 'Line', preview: 'bg-gray-800 w-12 h-1 rounded' },
]

const BG_COLORS = [
  '#ffffff', '#f8f7fc', '#1e1b2e', '#7c3aed', '#db2777', '#ea580c',
  '#facc15', '#16a34a', '#0d9488', '#0284c7', '#1d4ed8', '#fda4af',
  '#fef3c7', '#dcfce7', '#dbeafe', '#000000',
]

function TemplatesDrawer() {
  const [pending, setPending] = useState<GuruTemplate | null>(null)
  const [busy, setBusy] = useState(false)

  const apply = async (template: GuruTemplate, asNewPage = false) => {
    const store = useEditorStore.getState()
    const canvas = store.canvas
    if (!canvas) return
    setBusy(true)
    try {
      if (asNewPage) await store.addPage('blank')
      store.history?.record(true)
      await applyTemplateToCanvas(canvas, template)
      store.setDesignDimensions(
        template.width,
        template.height,
        null,
        template.background,
      )
      store.markDirty()
      store.showToast(`"${template.name}" template lag gaya`)
      setPending(null)
      if (window.innerWidth < 768) store.setDrawerOpen(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="p-3">
      <h3 className="font-bold mb-1">Templates</h3>
      <p className="text-xs text-gray-500 mb-3">
        Replace = current page badlega · Add as New Page = naya page banega.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {GURU_TEMPLATES.map((t) => (
          <button
            key={t.id}
            onClick={() => setPending(t)}
            className="text-left rounded-xl border overflow-hidden hover:border-violet-400 hover:ring-2 hover:ring-violet-200 transition bg-white"
          >
            <TemplatePreview template={t} />
            <span className="block px-2 py-1.5">
              <span className="block text-xs font-semibold truncate">{t.name}</span>
              <span className="block text-[11px] text-gray-500">
                {t.width}×{t.height}
              </span>
            </span>
          </button>
        ))}
      </div>

      {pending && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5">
            <h4 className="font-bold mb-1">Template lagayein?</h4>
            <p className="text-sm text-gray-600 mb-4">
              "{pending.name}" ({pending.width}×{pending.height}) lagane se is
              page ka current design badal jayega. Undo (Ctrl+Z) se wapas la
              sakte ho.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPending(null)}
                disabled={busy}
                className="flex-1 border-2 border-gray-200 font-semibold rounded-xl py-2.5 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => void apply(pending)}
                disabled={busy}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold rounded-xl py-2.5 text-sm"
              >
                {busy && <Loader2 size={16} className="animate-spin" />}
                Replace Page
              </button>
              <button
                onClick={() => void apply(pending, true)}
                disabled={busy}
                className="flex-1 inline-flex items-center justify-center gap-2 border-2 border-violet-600 text-violet-700 font-bold rounded-xl py-2.5 text-sm"
              >
                Add as New Page
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DrawerContent() {
  const activeTab = useEditorStore((s) => s.activeTab)
  const background = useEditorStore((s) => s.background)
  const setBackground = useEditorStore((s) => s.setBackground)

  const withCanvas = (fn: (canvas: NonNullable<ReturnType<typeof useEditorStore.getState>['canvas']>) => void) => {
    const { canvas } = useEditorStore.getState()
    if (canvas) fn(canvas)
    if (window.innerWidth < 768) useEditorStore.getState().setDrawerOpen(false)
  }

  switch (activeTab) {
    case 'templates':
      return <TemplatesDrawer />
    case 'elements':
      return (
        <div className="p-3">
          <h3 className="font-bold mb-2">Shapes</h3>
          <div className="grid grid-cols-3 gap-2">
            {SHAPES.map((s) => (
              <button
                key={s.kind}
                onClick={() => withCanvas((c) => addShape(c, s.kind))}
                className="flex flex-col items-center gap-2 rounded-xl border hover:border-violet-400 hover:bg-violet-50 py-3"
              >
                <span className={s.preview} />
                <span className="text-xs">{s.label}</span>
              </button>
            ))}
          </div>
          <h3 className="font-bold mt-4 mb-2">Icons</h3>
          <div className="grid grid-cols-4 gap-2">
            {ICON_PACK.map((icon) => (
              <button key={icon.kind} title={icon.label} onClick={() => withCanvas((c) => addIcon(c, icon.kind))}
                className="flex flex-col items-center gap-1 rounded-xl border hover:border-violet-400 hover:bg-violet-50 py-2.5">
                <span className="text-xl leading-none text-violet-600">{icon.glyph}</span>
                <span className="text-[10px]">{icon.label}</span>
              </button>
            ))}
            <button title="Hexagon" onClick={() => withCanvas(addPolygon)}
              className="flex flex-col items-center gap-1 rounded-xl border hover:border-violet-400 hover:bg-violet-50 py-2.5">
              <span className="text-xl leading-none text-teal-600">⬢</span>
              <span className="text-[10px]">Hexagon</span>
            </button>
          </div>
        </div>
      )
    case 'text':
      return (
        <div className="p-3 flex flex-col gap-2">
          <button onClick={() => withCanvas(addHeading)} className="text-left rounded-xl border hover:border-violet-400 hover:bg-violet-50 px-4 py-3">
            <span className="text-2xl font-bold" style={{ fontFamily: 'Poppins' }}>Heading add karo</span>
          </button>
          <button onClick={() => withCanvas(addSubheading)} className="text-left rounded-xl border hover:border-violet-400 hover:bg-violet-50 px-4 py-3">
            <span className="text-lg font-semibold">Subheading add karo</span>
          </button>
          <button onClick={() => withCanvas(addBodyText)} className="text-left rounded-xl border hover:border-violet-400 hover:bg-violet-50 px-4 py-3">
            <span className="text-sm">Body text add karo</span>
          </button>
          <p className="text-xs text-gray-500">Text par double-click karke likho. Font aur rang upar wali bar se badlo.</p>
        </div>
      )
    case 'uploads':
      return (
        <div className="p-3">
          <button
            onClick={async () => {
              const dataUrl = await pickImage()
              if (!dataUrl) return
              const { canvas } = useEditorStore.getState()
              if (canvas) await addImageFromDataUrl(canvas, dataUrl)
              if (window.innerWidth < 768) useEditorStore.getState().setDrawerOpen(false)
            }}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl py-3"
          >
            Photo upload karo
          </button>
          <p className="text-xs text-gray-500 mt-2">
            Photo lagane ke baad use select karo — upar Adjust, Remove BG aur Magic Layers milenge, sab free.
          </p>
        </div>
      )
    case 'background':
      return (
        <div className="p-3">
          <h3 className="font-bold mb-2">Background color</h3>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {BG_COLORS.map((c) => (
              <button
                key={c}
                aria-label={`Background ${c}`}
                onClick={() => setBackground(c)}
                className={`h-10 rounded-lg border-2 ${background === c ? 'border-violet-600' : 'border-gray-200'}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            Apna color:
            <input
              type="color"
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              className="w-10 h-10 rounded cursor-pointer border p-0.5"
            />
            <span className="text-gray-500">{background}</span>
          </label>
        </div>
      )
    case 'layers':
      return (
        <div className="p-2">
          <h3 className="font-bold px-1 mb-1">Layers</h3>
          <LayersPanel />
        </div>
      )
  }
}

export default function ToolRail() {
  const activeTab = useEditorStore((s) => s.activeTab)
  const drawerOpen = useEditorStore((s) => s.drawerOpen)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const setDrawerOpen = useEditorStore((s) => s.setDrawerOpen)

  const onTab = (tab: SideTab) => {
    if (tab === activeTab && drawerOpen) setDrawerOpen(false)
    else setActiveTab(tab)
  }

  return (
    <>
      {/* Desktop: left rail + drawer */}
      <div className="hidden md:flex shrink-0">
        <nav className="w-[72px] bg-white border-r flex flex-col items-stretch py-2 gap-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onTab(id)}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
                activeTab === id && drawerOpen ? 'text-violet-700 bg-violet-50' : 'text-gray-600 hover:text-violet-700'
              }`}
            >
              <Icon size={21} />
              {label}
            </button>
          ))}
        </nav>
        {drawerOpen && (
          <aside className="w-72 bg-white border-r overflow-y-auto">
            <DrawerContent />
          </aside>
        )}
      </div>

      {/* Mobile: bottom bar + sheet */}
      <div className="md:hidden">
        {drawerOpen && (
          <div className="fixed inset-x-0 bottom-16 z-30 max-h-[55vh] overflow-y-auto bg-white rounded-t-2xl shadow-2xl border-t">
            <div className="flex justify-end p-1">
              <button aria-label="Close panel" onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>
            <DrawerContent />
          </div>
        )}
        <nav className="fixed inset-x-0 bottom-0 z-30 h-16 bg-white border-t flex items-stretch">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onTab(id)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeTab === id && drawerOpen ? 'text-violet-700' : 'text-gray-600'
              }`}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>
      </div>
    </>
  )
}
