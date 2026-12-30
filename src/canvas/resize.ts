import { Point, type Canvas, type FabricObject, type Textbox } from 'fabric'
import { asGuru } from './engine'

export type ResizeFitMode = 'smart' | 'fill'

/** Full-bleed = background layer covering (almost) the whole old canvas. */
export function isFullBleed(
  obj: FabricObject,
  oldWidth: number,
  oldHeight: number,
): boolean {
  if (asGuru(obj).guruRole === 'background') return true
  const r = obj.getBoundingRect()
  return (
    r.width >= oldWidth * 0.95 &&
    r.height >= oldHeight * 0.95 &&
    r.left <= oldWidth * 0.05 &&
    r.top <= oldHeight * 0.05
  )
}

/**
 * Magic Resize algorithm:
 * - full-bleed backgrounds cover-scale (max ratio) and re-centre, so no
 *   empty edges appear;
 * - foreground scales uniformly (min ratio for Smart Fit, max ratio for
 *   Fill Frame), its centre is mapped proportionally into the new canvas,
 *   and in Smart Fit it is clamped inside the new bounds.
 */
export function resizeCanvas(
  canvas: Canvas,
  newWidth: number,
  newHeight: number,
  mode: ResizeFitMode = 'smart',
): void {
  const oldWidth = canvas.width ?? newWidth
  const oldHeight = canvas.height ?? newHeight
  if (oldWidth === newWidth && oldHeight === newHeight) return

  const ratioX = newWidth / oldWidth
  const ratioY = newHeight / oldHeight
  const coverScale = Math.max(ratioX, ratioY)
  const fitScale = Math.min(ratioX, ratioY)
  const fgScale = mode === 'fill' ? coverScale : fitScale

  canvas.discardActiveObject()

  for (const obj of canvas.getObjects()) {
    const center = obj.getCenterPoint()
    if (isFullBleed(obj, oldWidth, oldHeight)) {
      obj.set({
        scaleX: (obj.scaleX ?? 1) * coverScale,
        scaleY: (obj.scaleY ?? 1) * coverScale,
      })
      obj.setPositionByOrigin(
        new Point(newWidth / 2, newHeight / 2),
        'center',
        'center',
      )
    } else {
      obj.set({
        scaleX: (obj.scaleX ?? 1) * fgScale,
        scaleY: (obj.scaleY ?? 1) * fgScale,
      })
      if (obj.type === 'textbox' || obj.type === 'text' || obj.type === 'i-text') {
        const t = obj as Textbox
        // Keep text crisp: bake scale into font size / box width.
        t.set({
          fontSize: Math.max(6, (t.fontSize ?? 32) * fgScale),
          width: (t.width ?? 200) * fgScale,
          scaleX: 1,
          scaleY: 1,
        })
      }
      let cx = center.x * ratioX
      let cy = center.y * ratioY
      obj.setPositionByOrigin(new Point(cx, cy), 'center', 'center')
      if (mode === 'smart') {
        const r = obj.getBoundingRect()
        let dx = 0
        let dy = 0
        if (r.width <= newWidth) {
          if (r.left < 0) dx = -r.left
          else if (r.left + r.width > newWidth) dx = newWidth - (r.left + r.width)
        }
        if (r.height <= newHeight) {
          if (r.top < 0) dy = -r.top
          else if (r.top + r.height > newHeight) dy = newHeight - (r.top + r.height)
        }
        if (dx || dy) {
          cx += dx
          cy += dy
          obj.setPositionByOrigin(new Point(cx, cy), 'center', 'center')
        }
      }
    }
    obj.setCoords()
  }

  canvas.setDimensions({ width: newWidth, height: newHeight })
  canvas.requestRenderAll()
}
