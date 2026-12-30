export interface CanvasPreset {
  id: string
  name: string
  width: number
  height: number
  description: string
}

export interface DesignPage {
  id: string
  name?: string
  thumbnail?: string | null
  width: number
  height: number
  background: string
  /** Fabric.js serialized canvas (canvas.toObject([...])) */
  canvasJSON: Record<string, unknown> | null
}

export interface DesignDocument {
  id: string
  title: string
  presetId: string | null
  width: number
  height: number
  pages: DesignPage[]
  thumbnail: string | null
  createdAt: number
  updatedAt: number
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export function createDesign(
  title: string,
  width: number,
  height: number,
  presetId: string | null = null,
): DesignDocument {
  const now = Date.now()
  return {
    id: newId(),
    title,
    presetId,
    width,
    height,
    pages: [
      { id: newId(), name: 'Page 1', thumbnail: null, width, height, background: '#ffffff', canvasJSON: null },
    ],
    thumbnail: null,
    createdAt: now,
    updatedAt: now,
  }
}
