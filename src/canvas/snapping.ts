import type { Canvas, FabricObject } from 'fabric'

const SNAP = 6 // px in canvas coordinates
const GUIDE_COLOR = '#e6007e'

interface Guides {
  vertical: number[]
  horizontal: number[]
}

/**
 * Center + edge snapping with magenta guide lines (Canva-style).
 * Returns a detach function.
 */
export function attachSnapping(canvas: Canvas): () => void {
  let guides: Guides = { vertical: [], horizontal: [] }

  const onMoving = (e: { target?: FabricObject }) => {
    const obj = e.target
    if (!obj) return
    const cw = canvas.width ?? 0
    const ch = canvas.height ?? 0
    const w = obj.getScaledWidth()
    const h = obj.getScaledHeight()
    // Object center in canvas coords (origin-independent via bounding box)
    const rect = obj.getBoundingRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    guides = { vertical: [], horizontal: [] }

    const snapX = (target: number, current: number, apply: (d: number) => void) => {
      if (Math.abs(current - target) <= SNAP) {
        apply(target - current)
        guides.vertical.push(target)
        return true
      }
      return false
    }
    const snapY = (target: number, current: number, apply: (d: number) => void) => {
      if (Math.abs(current - target) <= SNAP) {
        apply(target - current)
        guides.horizontal.push(target)
        return true
      }
      return false
    }
    const moveX = (d: number) => obj.set({ left: (obj.left ?? 0) + d })
    const moveY = (d: number) => obj.set({ top: (obj.top ?? 0) + d })

    // Center, then edges
    if (!snapX(cw / 2, centerX, moveX)) {
      snapX(0, rect.left, moveX) || snapX(cw, rect.left + w, moveX)
    }
    if (!snapY(ch / 2, centerY, moveY)) {
      snapY(0, rect.top, moveY) || snapY(ch, rect.top + h, moveY)
    }
    obj.setCoords()
  }

  const onAfterRender = () => {
    if (!guides.vertical.length && !guides.horizontal.length) return
    const ctx = (canvas as unknown as { contextTop?: CanvasRenderingContext2D })
      .contextTop
    if (!ctx) return
    const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0]
    ctx.save()
    ctx.strokeStyle = GUIDE_COLOR
    ctx.lineWidth = 1
    ctx.setLineDash([6, 4])
    for (const x of guides.vertical) {
      const sx = x * vpt[0] + vpt[4]
      ctx.beginPath()
      ctx.moveTo(sx, 0)
      ctx.lineTo(sx, canvas.getHeight())
      ctx.stroke()
    }
    for (const y of guides.horizontal) {
      const sy = y * vpt[3] + vpt[5]
      ctx.beginPath()
      ctx.moveTo(0, sy)
      ctx.lineTo(canvas.getWidth(), sy)
      ctx.stroke()
    }
    ctx.restore()
  }

  const clear = () => {
    guides = { vertical: [], horizontal: [] }
    canvas.requestRenderAll()
  }

  canvas.on('object:moving', onMoving)
  canvas.on('after:render', onAfterRender)
  canvas.on('object:modified', clear)
  canvas.on('mouse:up', clear)

  return () => {
    canvas.off('object:moving', onMoving)
    canvas.off('after:render', onAfterRender)
    canvas.off('object:modified', clear)
    canvas.off('mouse:up', clear)
  }
}
