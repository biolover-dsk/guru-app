import { Canvas, FabricImage, FabricObject } from 'fabric'
import { newId } from '../types/design'
import { applyImageFilters, type ImageFilterState } from './filters'

export const SELECTION_COLOR = '#7c3aed'
export const CUSTOM_PROPS = [
  'guruId',
  'guruName',
  'guruLocked',
  'guruFilters',
  'guruRole',
] as const

/** Fabric object carrying GURU metadata (persisted in JSON). */
export type GuruObject = FabricObject & {
  guruId?: string
  guruName?: string
  guruLocked?: boolean
  guruFilters?: ImageFilterState
  /** e.g. 'background' for full-bleed layers (Magic Resize cover-fit). */
  guruRole?: string
}

export const asGuru = (obj: FabricObject): GuruObject => obj as GuruObject

export function ensureMeta(obj: FabricObject, name?: string): GuruObject {
  const g = asGuru(obj)
  if (!g.guruId) g.guruId = newId()
  if (!g.guruName) g.guruName = name ?? defaultName(obj)
  if (g.guruLocked === undefined) g.guruLocked = false
  return g
}

export function defaultName(obj: FabricObject): string {
  switch (obj.type) {
    case 'textbox':
    case 'text':
    case 'i-text':
      return 'Text'
    case 'image':
      return 'Photo'
    case 'rect':
      return 'Rectangle'
    case 'circle':
      return 'Circle'
    case 'triangle':
      return 'Triangle'
    case 'line':
      return 'Line'
    default:
      return obj.type ?? 'Layer'
  }
}

export function applySelectionStyle(obj: FabricObject): void {
  obj.set({
    borderColor: SELECTION_COLOR,
    cornerColor: '#ffffff',
    cornerStrokeColor: SELECTION_COLOR,
    cornerStyle: 'circle',
    transparentCorners: false,
    borderScaleFactor: 2,
  })
}

export function createCanvas(
  el: HTMLCanvasElement,
  width: number,
  height: number,
  background = '#ffffff',
): Canvas {
  const canvas = new Canvas(el, {
    width,
    height,
    backgroundColor: background,
    preserveObjectStacking: true,
    selectionColor: 'rgba(124,58,237,0.12)',
    selectionBorderColor: SELECTION_COLOR,
    selectionLineWidth: 1.5,
  })
  return canvas
}

export function serializeCanvas(canvas: Canvas): Record<string, unknown> {
  return canvas.toObject([...CUSTOM_PROPS]) as Record<string, unknown>
}

export async function loadCanvasJSON(
  canvas: Canvas,
  json: Record<string, unknown> | null,
  background: string,
): Promise<void> {
  if (json) {
    await canvas.loadFromJSON(json)
  } else {
    canvas.clear()
  }
  canvas.backgroundColor = background
  canvas.getObjects().forEach((obj) => {
    ensureMeta(obj)
    applySelectionStyle(obj)
    applyLockState(obj)
    const g = asGuru(obj)
    if (obj instanceof FabricImage && g.guruFilters) {
      applyImageFilters(obj, g.guruFilters)
    }
  })
  canvas.requestRenderAll()
}

export function applyLockState(obj: FabricObject): void {
  const locked = Boolean(asGuru(obj).guruLocked)
  obj.set({
    lockMovementX: locked,
    lockMovementY: locked,
    lockRotation: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    hasControls: !locked,
    editable: !locked,
  } as Partial<FabricObject>)
}

export function disposeCanvas(canvas: Canvas): void {
  canvas.dispose().catch(() => undefined)
}

export function findObject(canvas: Canvas, id: string): GuruObject | undefined {
  return canvas.getObjects().map(asGuru).find((o) => o.guruId === id)
}
