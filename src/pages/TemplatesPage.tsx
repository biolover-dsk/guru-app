import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, Search } from 'lucide-react'
import {
  GURU_TEMPLATES,
  TEMPLATE_CATEGORIES,
  createDesignFromTemplate,
  renderTemplatePreview,
  type GuruTemplate,
  type TemplateCategory,
} from '../canvas/templates'
import { localRepository } from '../features/projects/localRepository'

export function TemplatePreview({ template }: { template: GuruTemplate }) {
  return (
    <div
      className="w-full overflow-hidden bg-gray-100"
      style={{ aspectRatio: `${template.width} / ${template.height}` }}
      // Preview markup is generated from our own template data only.
      dangerouslySetInnerHTML={{ __html: renderTemplatePreview(template) }}
    />
  )
}

export default function TemplatesPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'All' | TemplateCategory>('All')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(
    () =>
      GURU_TEMPLATES.filter(
        (t) =>
          (category === 'All' || t.category === category) &&
          (t.name + ' ' + t.description + ' ' + t.category)
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      ),
    [query, category],
  )

  const useTemplate = async (template: GuruTemplate) => {
    setBusyId(template.id)
    setError(null)
    try {
      const design = await createDesignFromTemplate(template)
      await localRepository.save(design)
      navigate(`/editor/${design.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Template khul nahi paya')
      setBusyId(null)
    }
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center gap-3 px-4 sm:px-6 py-4 bg-white shadow-sm sticky top-0 z-10">
        <Link to="/" aria-label="Back to dashboard" className="p-2 rounded-lg hover:bg-violet-50">
          <ArrowLeft size={20} />
        </Link>
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white flex items-center justify-center font-black text-xl">
          G
        </div>
        <div>
          <div className="text-xl font-black leading-tight">Templates</div>
          <div className="text-xs text-gray-500">Sab free, koi premium nahi</div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <div className="relative mb-4">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Template dhundho… (sale, yoga, birthday)"
            className="w-full border rounded-xl pl-10 pr-4 py-3 bg-white outline-none focus:ring-2 focus:ring-violet-400"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
          {TEMPLATE_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold border-2 ${
                category === c
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : 'border-gray-200 bg-white hover:border-violet-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center text-gray-500 shadow">
            Is naam ka template nahi mila. Kuch aur search karo.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filtered.map((t) => (
              <div key={t.id} className="bg-white rounded-2xl shadow overflow-hidden flex flex-col">
                <div className="relative">
                  <TemplatePreview template={t} />
                  <span className="absolute top-2 right-2 text-[11px] font-bold bg-black/60 text-white rounded-full px-2 py-0.5">
                    {t.width}×{t.height}
                  </span>
                </div>
                <div className="p-3 flex-1 flex flex-col">
                  <div className="font-semibold text-sm">{t.name}</div>
                  <div className="text-xs text-gray-500 mb-3">
                    {t.category} · {t.description}
                  </div>
                  <button
                    onClick={() => void useTemplate(t)}
                    disabled={busyId !== null}
                    className="mt-auto w-full inline-flex items-center justify-center gap-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg py-2"
                  >
                    {busyId === t.id && <Loader2 size={15} className="animate-spin" />}
                    Use Template
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
