import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, HardDrive, Image as ImageIcon, LayoutTemplate, Pencil, Plus, Sparkles, Trash2, Upload, Wand2 } from 'lucide-react'
import { CANVAS_PRESETS } from '../canvas/presets'
import { createDesign, type DesignDocument } from '../types/design'
import { localRepository } from '../features/projects/localRepository'
import { isNative, platform } from '../platform/isNative'
import { saveFile } from '../platform/saveFile'
import { GURU_TEMPLATES, createDesignFromTemplate } from '../canvas/templates'
import { newId } from '../types/design'

function editedLabel(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Abhi abhi'
  if (mins < 60) return `${mins} min pehle`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} ghante pehle`
  return new Date(ts).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const [designs, setDesigns] = useState<DesignDocument[]>([])
  const [customW, setCustomW] = useState(1080)
  const [customH, setCustomH] = useState(1080)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<DesignDocument | null>(null)
  const [renaming, setRenaming] = useState<DesignDocument | null>(null)
  const [renameText, setRenameText] = useState('')
  const [storage, setStorage] = useState<string>('')
  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3500) }

  const refresh = useCallback(async () => {
    setDesigns(await localRepository.list())
  }, [])

  useEffect(() => {
    void refresh()
    if (navigator.storage?.estimate) {
      void navigator.storage.estimate().then((e) => {
        const used = ((e.usage ?? 0) / 1048576).toFixed(1)
        const quota = e.quota ? ` / ${(e.quota / 1073741824).toFixed(1)} GB` : ''
        setStorage(`${used} MB${quota}`)
      }).catch(() => undefined)
    }
  }, [refresh])

  const create = async (title: string, w: number, h: number, presetId: string | null) => {
    try {
      const design = createDesign(title, w, h, presetId)
      await localRepository.save(design)
      navigate(`/editor/${design.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Design nahi ban paya')
    }
  }

  const exportBackup = async () => {
    const all = await localRepository.list()
    await saveFile({ filename: 'guru-backup.json', text: JSON.stringify({ app: 'GURU', version: 1, exportedAt: Date.now(), designs: all }, null, 2), mimeType: 'application/json' })
    showToast(`${all.length} design ka backup download ho gaya`)
  }
  const importBackup = () => {
    const input = document.createElement('input')
    input.type = 'file'; input.accept = 'application/json,.json'
    input.onchange = async () => {
      const file = input.files?.[0]; if (!file) return
      try {
        const parsed = JSON.parse(await file.text()) as { designs?: DesignDocument[] } | DesignDocument[]
        const list = Array.isArray(parsed) ? parsed : parsed.designs
        if (!Array.isArray(list)) throw new Error('Backup file sahi nahi hai')
        let count = 0
        for (const d of list) {
          if (!d || !Array.isArray(d.pages)) continue
          await localRepository.save({ ...d, id: newId(), title: `${d.title ?? 'Imported design'} (imported)` })
          count++
        }
        await refresh(); showToast(`${count} design import ho gaye`)
      } catch (err) { setError(err instanceof Error ? err.message : 'Import nahi ho paya') }
    }
    input.click()
  }
  const loadSamples = async () => {
    try {
      const picks = [GURU_TEMPLATES[0], GURU_TEMPLATES[2] ?? GURU_TEMPLATES[1]].filter(Boolean)
      for (const t of picks) {
        const d = await createDesignFromTemplate(t)
        // make it multi-page: duplicate page as page 2 with tweaked name
        const p2 = { ...d.pages[0], id: newId(), name: 'Page 2' }
        d.pages = [{ ...d.pages[0], name: 'Page 1' }, p2]
        d.title = `${t.name} (Sample)`
        await localRepository.save(d)
      }
      await refresh(); showToast('Sample projects load ho gaye')
    } catch (err) { setError(err instanceof Error ? err.message : 'Sample load nahi hua') }
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-4 sm:px-6 py-4 bg-white shadow-sm sticky top-0 z-10 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white flex items-center justify-center font-black text-xl">
            G
          </div>
          <span className="text-2xl font-black tracking-wide">GURU</span>
        </div>
        <span className="text-xs sm:text-sm text-gray-500 text-right">
          {isNative() ? `Android app (${platform()})` : 'Web app'} · Sab kuch FREE, koi premium nahi
        </span>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-3xl sm:text-4xl font-black mb-2 flex items-center gap-2">
          Design banao <Sparkles className="text-violet-600" />
        </h1>
        <p className="text-gray-600 mb-4">
          Size chuno, editor khulega — text, photo, shapes, layers, BG Remove,
          Magic Layers, sab free.
        </p>
        <Link
          to="/templates"
          className="mb-8 flex items-center gap-3 bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white rounded-2xl px-5 py-4 shadow hover:shadow-lg transition"
        >
          <LayoutTemplate size={28} />
          <span>
            <span className="block font-bold">Ready-made Templates dekho</span>
            <span className="block text-sm text-violet-100">
              Sale, Yoga, Birthday, Thumbnail… ek tap me design shuru
            </span>
          </span>
        </Link>
        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
        <div className="flex flex-wrap items-center gap-2 mb-8">
          <button onClick={() => void exportBackup()} className="inline-flex items-center gap-1.5 bg-white shadow rounded-lg px-3 py-2 text-sm font-semibold hover:ring-2 hover:ring-violet-300"><Download size={16} /> Backup Export</button>
          <button onClick={importBackup} className="inline-flex items-center gap-1.5 bg-white shadow rounded-lg px-3 py-2 text-sm font-semibold hover:ring-2 hover:ring-violet-300"><Upload size={16} /> Backup Import</button>
          {designs.length === 0 && (
            <button onClick={() => void loadSamples()} className="inline-flex items-center gap-1.5 bg-violet-600 text-white shadow rounded-lg px-3 py-2 text-sm font-semibold"><Wand2 size={16} /> Load Sample Projects</button>
          )}
          {storage && <span className="inline-flex items-center gap-1 text-xs text-gray-500"><HardDrive size={14} /> Storage: {storage}</span>}
        </div>

        <h2 className="font-bold text-lg mb-3">Create design</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-4">
          {CANVAS_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => void create(p.name, p.width, p.height, p.id)}
              className="bg-white rounded-2xl p-4 shadow hover:shadow-lg hover:ring-2 hover:ring-violet-400 transition text-left"
            >
              <div
                className="bg-gradient-to-br from-violet-100 to-fuchsia-100 rounded-lg mx-auto mb-3 flex items-center justify-center"
                style={{
                  width: p.width >= p.height ? 72 : Math.max(28, (72 * p.width) / p.height),
                  height: p.height >= p.width ? 72 : Math.max(28, (72 * p.height) / p.width),
                }}
              >
                <Plus className="text-violet-600" size={20} />
              </div>
              <div className="font-bold text-sm">{p.name}</div>
              <div className="text-xs text-gray-500">
                {p.width} × {p.height} · {p.description}
              </div>
            </button>
          ))}

          <div className="bg-white rounded-2xl p-4 shadow text-left">
            <div className="font-bold text-sm mb-2">Custom size</div>
            <div className="flex items-center gap-1.5 mb-2">
              <input aria-label="Width" type="number" min={50} max={8000} value={customW}
                onChange={(e) => setCustomW(Number(e.target.value))}
                className="w-full border rounded-lg px-2 py-1.5 text-sm" />
              <span className="text-gray-400">×</span>
              <input aria-label="Height" type="number" min={50} max={8000} value={customH}
                onChange={(e) => setCustomH(Number(e.target.value))}
                className="w-full border rounded-lg px-2 py-1.5 text-sm" />
            </div>
            <button
              onClick={() => {
                const w = Math.min(8000, Math.max(50, customW || 1080))
                const h = Math.min(8000, Math.max(50, customH || 1080))
                void create('Custom design', w, h, null)
              }}
              className="w-full bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg py-2 text-sm"
            >
              Banao
            </button>
          </div>
        </div>

        <h2 className="font-bold text-lg mt-10 mb-3">My Projects</h2>
        {designs.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center text-gray-500 shadow">
            <ImageIcon className="mx-auto mb-2 text-gray-300" size={40} />
            Abhi koi design nahi hai. Upar se size chun kar pehla design banao.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {designs.map((d) => (
              <div key={d.id} className="bg-white rounded-2xl shadow overflow-hidden flex flex-col">
                <button onClick={() => navigate(`/editor/${d.id}`)} className="block bg-[#eceaf4]">
                  {d.thumbnail ? (
                    <img src={d.thumbnail} alt={d.title} className="w-full h-36 object-contain" />
                  ) : (
                    <div className="w-full h-36 flex items-center justify-center text-gray-300">
                      <ImageIcon size={36} />
                    </div>
                  )}
                </button>
                <div className="p-3 flex-1 flex flex-col">
                  <div className="font-semibold text-sm truncate">{d.title}</div>
                  <div className="text-xs text-gray-500 mb-2 flex items-center gap-1.5 flex-wrap">
                    <span>{d.width} × {d.height} · {editedLabel(d.updatedAt)}</span>
                    <span className="bg-violet-100 text-violet-800 font-semibold rounded-full px-2 py-0.5">{d.pages?.length ?? 1} page{(d.pages?.length ?? 1) > 1 ? 's' : ''}</span>
                  </div>
                  <div className="mt-auto flex items-center gap-1">
                    <button
                      onClick={() => navigate(`/editor/${d.id}`)}
                      className="flex-1 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg py-1.5"
                    >
                      Open
                    </button>
                    <button aria-label="Rename" onClick={() => { setRenaming(d); setRenameText(d.title) }} className="p-2 rounded-lg hover:bg-violet-50">
                      <Pencil size={16} />
                    </button>
                    <button aria-label="Delete" onClick={() => setConfirmDelete(d)} className="p-2 rounded-lg hover:bg-red-50 text-red-600">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      {toast && <div className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[60] bg-gray-900 text-white text-sm font-medium rounded-full px-4 py-2.5 shadow-2xl">{toast}</div>}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setConfirmDelete(null)}>
          <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-1">Design delete karein?</h3>
            <p className="text-sm text-gray-600 mb-4">"{confirmDelete.title}" delete ho jayega, ye wapas nahi aayega.</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 border-2 border-gray-200 font-semibold rounded-xl py-2.5 text-sm">Cancel</button>
              <button onClick={() => { void localRepository.remove(confirmDelete.id).then(refresh); setConfirmDelete(null); showToast('Design delete ho gaya') }} className="flex-1 bg-red-600 text-white font-bold rounded-xl py-2.5 text-sm">Delete</button>
            </div>
          </div>
        </div>
      )}
      {renaming && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setRenaming(null)}>
          <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-3">Design ka naam</h3>
            <input autoFocus value={renameText} onChange={(e) => setRenameText(e.target.value)} className="w-full border rounded-lg px-3 py-2 mb-4" />
            <div className="flex gap-2">
              <button onClick={() => setRenaming(null)} className="flex-1 border-2 border-gray-200 font-semibold rounded-xl py-2.5 text-sm">Cancel</button>
              <button onClick={() => { if (renameText.trim()) void localRepository.rename(renaming.id, renameText.trim()).then(refresh); setRenaming(null) }} className="flex-1 bg-violet-600 text-white font-bold rounded-xl py-2.5 text-sm">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
