import { useEffect, useRef, useState } from 'react'
import type { FabricImage } from 'fabric'
import { RotateCcw, X } from 'lucide-react'
import { activeObject, useEditorStore } from '../../store/useEditorStore'
import {
  FILTER_PRESETS,
  applyImageFilters,
  presetState,
  type FilterPresetId,
  type ImageFilterState,
} from '../../canvas/filters'

const SLIDERS: {
  key: 'brightness' | 'contrast' | 'saturation' | 'hue' | 'blur' | 'grayscale' | 'sepia'
  label: string
  min: number
  max: number
}[] = [
  { key: 'brightness', label: 'Brightness', min: -1, max: 1 },
  { key: 'contrast', label: 'Contrast', min: -1, max: 1 },
  { key: 'saturation', label: 'Saturation', min: -1, max: 1 },
  { key: 'hue', label: 'Hue', min: -1, max: 1 },
  { key: 'blur', label: 'Blur', min: 0, max: 1 },
  { key: 'grayscale', label: 'Grayscale', min: 0, max: 1 },
  { key: 'sepia', label: 'Sepia', min: 0, max: 1 },
]

export default function ImageAdjustPanel({ onClose }: { onClose: () => void }) {
  const selected = useEditorStore((s) => s.selected)
  const [state, setState] = useState<ImageFilterState | null>(null)
  const rafRef = useRef<number | null>(null)
  const pendingRef = useRef<ImageFilterState | null>(null)

  useEffect(() => {
    if (selected?.type === 'image' && selected.guruFilters) {
      setState(selected.guruFilters)
    }
    // Only seed when a different image gets selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id])

  if (!selected || selected.type !== 'image' || !state) return null

  const applyLive = (next: ImageFilterState) => {
    setState(next)
    pendingRef.current = next
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      const canvas = useEditorStore.getState().canvas
      const obj = activeObject()
      if (canvas && obj && obj.type === 'image' && pendingRef.current) {
        applyImageFilters(obj as FabricImage, pendingRef.current)
        canvas.requestRenderAll()
      }
    })
  }

  /** Commit = one history snapshot + autosave. */
  const commit = (next: ImageFilterState) => {
    const canvas = useEditorStore.getState().canvas
    const obj = activeObject()
    if (canvas && obj && obj.type === 'image') {
      applyImageFilters(obj as FabricImage, next)
      canvas.requestRenderAll()
    }
    useEditorStore.getState().markDirty()
  }

  const choosePreset = (id: FilterPresetId) => {
    const next = presetState(id)
    setState(next)
    commit(next)
  }

  return (
    <div className="fixed inset-x-0 bottom-16 z-40 max-h-[62dvh] overflow-y-auto bg-white rounded-t-2xl shadow-2xl border-t p-4 md:inset-x-auto md:right-3 md:bottom-auto md:top-32 md:w-80 md:max-h-[75dvh] md:rounded-2xl md:border">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold">Photo Adjust karo</h3>
        <button aria-label="Close adjust" onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100">
          <X size={18} />
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2">
        {FILTER_PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => choosePreset(p.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold border-2 ${
              state.preset === p.id
                ? 'border-violet-600 bg-violet-50 text-violet-800'
                : 'border-gray-200 hover:border-violet-300'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2.5">
        {SLIDERS.map(({ key, label, min, max }) => (
          <label key={key} className="flex items-center gap-2 text-sm">
            <span className="w-24 shrink-0 text-gray-600">{label}</span>
            <input
              aria-label={label}
              type="range"
              min={min}
              max={max}
              step={0.01}
              value={state[key]}
              onChange={(e) =>
                applyLive({ ...state, preset: 'none', [key]: Number(e.target.value) })
              }
              onPointerUp={() => commit(state)}
              onBlur={() => commit(state)}
              className="flex-1 accent-violet-600"
            />
            <span className="w-10 text-right tabular-nums text-xs text-gray-500">
              {Math.round(state[key] * 100)}
            </span>
          </label>
        ))}

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={state.invert}
            onChange={(e) => {
              const next = { ...state, preset: 'none' as const, invert: e.target.checked }
              setState(next)
              commit(next)
            }}
            className="accent-violet-600 w-4 h-4"
          />
          Invert colors
        </label>
      </div>

      <button
        onClick={() => choosePreset('none')}
        className="mt-4 w-full inline-flex items-center justify-center gap-2 border-2 border-gray-200 hover:border-violet-400 font-semibold rounded-xl py-2.5 text-sm"
      >
        <RotateCcw size={16} /> Reset — sab normal karo
      </button>
    </div>
  )
}
