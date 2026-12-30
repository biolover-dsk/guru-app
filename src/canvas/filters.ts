import { filters, type FabricImage } from 'fabric'

/**
 * GURU image adjustment state. Stored on the fabric object as
 * `guruFilters` (whitelisted in serializeCanvas) so sliders survive
 * save/reload; the actual fabric filter chain is rebuilt from it.
 */
export type FilterPresetId =
  | 'none'
  | 'vivid'
  | 'warm'
  | 'cool'
  | 'bw'
  | 'vintage'
  | 'fade'
  | 'dramatic'

export interface ImageFilterState {
  preset: FilterPresetId
  /** -1..1 */
  brightness: number
  contrast: number
  saturation: number
  hue: number
  /** 0..1 */
  blur: number
  grayscale: number
  sepia: number
  invert: boolean
}

export const DEFAULT_FILTERS: ImageFilterState = {
  preset: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  invert: false,
}

export const FILTER_PRESETS: {
  id: FilterPresetId
  label: string
  state: Partial<ImageFilterState>
}[] = [
  { id: 'none', label: 'None', state: {} },
  {
    id: 'vivid',
    label: 'Vivid',
    state: { saturation: 0.45, contrast: 0.18, brightness: 0.04 },
  },
  {
    id: 'warm',
    label: 'Warm',
    state: { sepia: 0.35, saturation: 0.15, brightness: 0.05, hue: -0.03 },
  },
  {
    id: 'cool',
    label: 'Cool',
    state: { hue: 0.06, saturation: 0.1, contrast: 0.08, brightness: 0.02 },
  },
  {
    id: 'bw',
    label: 'B&W',
    state: { grayscale: 1, contrast: 0.15 },
  },
  {
    id: 'vintage',
    label: 'Vintage',
    state: { sepia: 0.55, saturation: -0.25, contrast: -0.08, brightness: 0.06 },
  },
  {
    id: 'fade',
    label: 'Fade',
    state: { brightness: 0.14, contrast: -0.22, saturation: -0.3 },
  },
  {
    id: 'dramatic',
    label: 'Dramatic',
    state: { contrast: 0.38, saturation: 0.25, brightness: -0.06 },
  },
]

export function presetState(id: FilterPresetId): ImageFilterState {
  const preset = FILTER_PRESETS.find((p) => p.id === id)
  return { ...DEFAULT_FILTERS, ...(preset?.state ?? {}), preset: id }
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(v) ? v : 0))

export function normalizeFilters(
  raw: Partial<ImageFilterState> | undefined | null,
): ImageFilterState {
  if (!raw) return { ...DEFAULT_FILTERS }
  return {
    preset: raw.preset ?? 'none',
    brightness: clamp(raw.brightness ?? 0, -1, 1),
    contrast: clamp(raw.contrast ?? 0, -1, 1),
    saturation: clamp(raw.saturation ?? 0, -1, 1),
    hue: clamp(raw.hue ?? 0, -1, 1),
    blur: clamp(raw.blur ?? 0, 0, 1),
    grayscale: clamp(raw.grayscale ?? 0, 0, 1),
    sepia: clamp(raw.sepia ?? 0, 0, 1),
    invert: Boolean(raw.invert),
  }
}

const EPS = 0.001

/** Sepia colour matrix interpolated with identity by `amount` (0..1). */
type Mat20 = [
  number, number, number, number, number,
  number, number, number, number, number,
  number, number, number, number, number,
  number, number, number, number, number,
]

function sepiaMatrix(amount: number): Mat20 {
  const sepia = [
    0.393, 0.769, 0.189, 0, 0,
    0.349, 0.686, 0.168, 0, 0,
    0.272, 0.534, 0.131, 0, 0,
    0, 0, 0, 1, 0,
  ]
  const identity = [
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 1, 0,
  ]
  return sepia.map(
    (v, i) => identity[i] + (v - identity[i]) * amount,
  ) as Mat20
}

/**
 * Rebuild the fabric filter chain from GURU state and apply it.
 * Grayscale amount is expressed as desaturation so the slider is gradual;
 * sepia amount interpolates the sepia colour matrix.
 */
export function applyImageFilters(
  img: FabricImage,
  rawState: Partial<ImageFilterState> | undefined | null,
): ImageFilterState {
  const state = normalizeFilters(rawState)
  const chain: InstanceType<typeof filters.BaseFilter>[] = []

  if (Math.abs(state.brightness) > EPS)
    chain.push(new filters.Brightness({ brightness: state.brightness }))
  if (Math.abs(state.contrast) > EPS)
    chain.push(new filters.Contrast({ contrast: state.contrast }))

  const saturation = clamp(state.saturation - state.grayscale, -1, 1)
  if (Math.abs(saturation) > EPS)
    chain.push(new filters.Saturation({ saturation }))
  if (state.grayscale >= 0.999)
    chain.push(new filters.Grayscale({ mode: 'luminosity' }))

  if (Math.abs(state.hue) > EPS)
    chain.push(new filters.HueRotation({ rotation: state.hue }))
  if (state.sepia > EPS)
    chain.push(new filters.ColorMatrix({ matrix: sepiaMatrix(state.sepia) }))
  if (state.blur > EPS)
    // Fabric blur is a fraction of image size; cap the slider's effect so
    // 1.0 is a strong-but-usable blur instead of a total wash.
    chain.push(new filters.Blur({ blur: state.blur * 0.25 }))
  if (state.invert) chain.push(new filters.Invert({ invert: true, alpha: false }))

  img.filters = chain
  img.applyFilters()
  ;(img as FabricImage & { guruFilters?: ImageFilterState }).guruFilters = state
  return state
}

export function getImageFilters(img: FabricImage): ImageFilterState {
  return normalizeFilters(
    (img as FabricImage & { guruFilters?: ImageFilterState }).guruFilters,
  )
}
