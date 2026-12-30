import { FabricImage, type Canvas } from 'fabric'
import { applySelectionStyle, ensureMeta } from '../../canvas/engine'
import { buildText } from '../../canvas/objects'
import { downscaleDataUrl } from '../projects/localRepository'
import {
  aiMaxSize,
  blobToDataUrl,
  loadImage,
  prepareAiInput,
  removeBackgroundBlob,
  type ProgressFn,
} from './bgRemover'

/**
 * Magic Layers (Beta, on-device).
 * A provider analyses one photo and returns editable layers. The local
 * provider uses the BG-removal alpha mask: subject cutout, a background
 * plate with the subject hole filled by a blurred/dilated approximation,
 * separate object cutouts via connected components, and optional OCR text.
 * A cloud provider could implement the same interface later.
 */
export type MagicLayerKind = 'background' | 'subject' | 'object' | 'text'

export interface MagicLayer {
  id: string
  kind: MagicLayerKind
  name: string
  /** Full-frame transparent PNG/WebP data URL (image layers). */
  dataUrl?: string
  text?: string
  /** Bounding box as fractions of the source photo. */
  bbox: { x: number; y: number; w: number; h: number }
  note?: string
}

export interface MagicLayersOptions {
  ocr: boolean
  ocrLang: 'eng' | 'eng+hin'
}

export interface MagicLayersResult {
  layers: MagicLayer[]
  notes: string[]
}

export interface MagicLayersProvider {
  id: string
  name: string
  analyze(
    dataUrl: string,
    opts: MagicLayersOptions,
    onProgress?: ProgressFn,
  ): Promise<MagicLayersResult>
}

const makeCanvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

const ctxOf = (c: HTMLCanvasElement) => {
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Canvas support nahi hai')
  return ctx
}

async function toStoredUrl(c: HTMLCanvasElement): Promise<string> {
  return downscaleDataUrl(c.toDataURL('image/png'), aiMaxSize())
}

/**
 * Background plate: original photo with the subject region covered by a
 * heavily blurred, dilated copy of itself. This is an approximation —
 * fine for placing the cutout back on top or slight moves, not a true
 * inpainting of what was behind the subject.
 */
function buildBackgroundPlate(
  original: HTMLImageElement,
  mask: HTMLCanvasElement,
): HTMLCanvasElement {
  const w = original.naturalWidth || original.width
  const h = original.naturalHeight || original.height
  const out = makeCanvas(w, h)
  const ctx = ctxOf(out)
  ctx.drawImage(original, 0, 0, w, h)

  // Dilated + feathered subject mask.
  const dilated = makeCanvas(w, h)
  const dctx = ctxOf(dilated)
  const grow = Math.max(6, Math.round(Math.max(w, h) * 0.02))
  dctx.filter = `blur(${Math.max(4, grow / 2)}px)`
  for (const [dx, dy] of [
    [0, 0], [grow, 0], [-grow, 0], [0, grow], [0, -grow],
    [grow, grow], [-grow, -grow], [grow, -grow], [-grow, grow],
  ]) {
    dctx.drawImage(mask, dx, dy, w, h)
  }
  dctx.filter = 'none'

  // Blurred fill, kept only inside the dilated mask.
  const fill = makeCanvas(w, h)
  const fctx = ctxOf(fill)
  fctx.filter = `blur(${Math.max(12, Math.round(Math.max(w, h) * 0.04))}px)`
  fctx.drawImage(original, 0, 0, w, h)
  fctx.filter = 'none'
  fctx.globalCompositeOperation = 'destination-in'
  fctx.drawImage(dilated, 0, 0)

  ctx.drawImage(fill, 0, 0)
  return out
}

interface Component {
  area: number
  bbox: { x: number; y: number; w: number; h: number }
  mask: HTMLCanvasElement // small (analysis resolution)
}

/** Connected components (4-connectivity) on the alpha mask. */
function connectedComponents(
  mask: HTMLCanvasElement,
  minAreaFraction = 0.02,
): Component[] {
  const maxDim = 256
  const scale = Math.min(1, maxDim / Math.max(mask.width, mask.height))
  const w = Math.max(1, Math.round(mask.width * scale))
  const h = Math.max(1, Math.round(mask.height * scale))
  const small = makeCanvas(w, h)
  const sctx = ctxOf(small)
  sctx.drawImage(mask, 0, 0, w, h)
  const data = sctx.getImageData(0, 0, w, h).data
  const solid = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) solid[i] = data[i * 4 + 3] > 128 ? 1 : 0

  const seen = new Uint8Array(w * h)
  const components: Component[] = []
  const minArea = w * h * minAreaFraction

  for (let start = 0; start < w * h; start++) {
    if (!solid[start] || seen[start]) continue
    const queue = [start]
    seen[start] = 1
    const pixels: number[] = []
    let minX = w, minY = h, maxX = 0, maxY = 0
    while (queue.length) {
      const p = queue.pop() as number
      pixels.push(p)
      const x = p % w
      const y = (p / w) | 0
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      const neighbours = [
        x > 0 ? p - 1 : -1,
        x < w - 1 ? p + 1 : -1,
        y > 0 ? p - w : -1,
        y < h - 1 ? p + w : -1,
      ]
      for (const n of neighbours) {
        if (n >= 0 && solid[n] && !seen[n]) {
          seen[n] = 1
          queue.push(n)
        }
      }
    }
    if (pixels.length < minArea) continue
    const compMask = makeCanvas(w, h)
    const cctx = ctxOf(compMask)
    const imgData = cctx.createImageData(w, h)
    for (const p of pixels) {
      imgData.data[p * 4 + 3] = 255
      imgData.data[p * 4] = 255
      imgData.data[p * 4 + 1] = 255
      imgData.data[p * 4 + 2] = 255
    }
    cctx.putImageData(imgData, 0, 0)
    components.push({
      area: pixels.length / (w * h),
      bbox: {
        x: minX / w,
        y: minY / h,
        w: (maxX - minX + 1) / w,
        h: (maxY - minY + 1) / h,
      },
      mask: compMask,
    })
  }
  return components.sort((a, b) => b.area - a.area).slice(0, 8)
}

/** Cut one component out of the full-res cutout using its small mask. */
function componentCutout(
  cutout: HTMLImageElement,
  comp: Component,
): HTMLCanvasElement {
  const w = cutout.naturalWidth || cutout.width
  const h = cutout.naturalHeight || cutout.height
  const out = makeCanvas(w, h)
  const ctx = ctxOf(out)
  ctx.drawImage(cutout, 0, 0, w, h)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(comp.mask, 0, 0, w, h)
  return out
}

async function ocrTextLayers(
  dataUrl: string,
  lang: 'eng' | 'eng+hin',
  imgW: number,
  imgH: number,
  onProgress?: ProgressFn,
): Promise<MagicLayer[]> {
  onProgress?.('Text padha ja raha hai (OCR)…', null)
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker(lang, undefined, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        onProgress?.('Text padha ja raha hai (OCR)…', Math.round(m.progress * 100))
      } else if (m.status.includes('loading')) {
        onProgress?.('OCR language data download ho raha hai…', Math.round(m.progress * 100))
      }
    },
  })
  try {
    const { data } = await worker.recognize(dataUrl, {}, { blocks: true })
    const layers: MagicLayer[] = []
    for (const block of data.blocks ?? []) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          const text = line.text.trim()
          if (!text || line.confidence < 40) continue
          layers.push({
            id: `text-${layers.length}`,
            kind: 'text',
            name: `Text: ${text.slice(0, 24)}`,
            text,
            bbox: {
              x: line.bbox.x0 / imgW,
              y: line.bbox.y0 / imgH,
              w: (line.bbox.x1 - line.bbox.x0) / imgW,
              h: (line.bbox.y1 - line.bbox.y0) / imgH,
            },
          })
        }
      }
    }
    return layers.slice(0, 12)
  } finally {
    await worker.terminate().catch(() => undefined)
  }
}

export const localMagicLayersProvider: MagicLayersProvider = {
  id: 'local',
  name: 'On-Device (Beta)',
  async analyze(dataUrl, opts, onProgress) {
    const input = await prepareAiInput(dataUrl)
    const cutoutBlob = await removeBackgroundBlob(input.blob, onProgress)
    onProgress?.('Layers alag ki ja rahi hain…', null)

    const original = await loadImage(input.dataUrl)
    const cutoutUrl = await blobToDataUrl(cutoutBlob)
    const cutout = await loadImage(cutoutUrl)
    const w = original.naturalWidth || original.width
    const h = original.naturalHeight || original.height

    // Alpha mask of the subject.
    const mask = makeCanvas(w, h)
    ctxOf(mask).drawImage(cutout, 0, 0, w, h)

    const layers: MagicLayer[] = []
    const notes: string[] = [
      'Background layer me subject wali jagah blur-fill se bhari gayi hai (asli peeche ka hissa AI guess hai).',
    ]

    const plate = buildBackgroundPlate(original, mask)
    layers.push({
      id: 'background',
      kind: 'background',
      name: 'Background',
      dataUrl: await toStoredUrl(plate),
      bbox: { x: 0, y: 0, w: 1, h: 1 },
      note: 'Subject hata kar bhara gaya background',
    })

    const components = connectedComponents(mask)
    if (components.length <= 1) {
      layers.push({
        id: 'subject',
        kind: 'subject',
        name: 'Subject (cutout)',
        dataUrl: await downscaleDataUrl(cutoutUrl, aiMaxSize()),
        bbox: components[0]?.bbox ?? { x: 0, y: 0, w: 1, h: 1 },
      })
      if (components.length === 0) {
        notes.push('Photo me alag subject saaf nahi mila — poori photo hi subject layer bani hai.')
      }
    } else {
      let i = 1
      for (const comp of components) {
        layers.push({
          id: `object-${i}`,
          kind: 'object',
          name: `Object ${i}`,
          dataUrl: await toStoredUrl(componentCutout(cutout, comp)),
          bbox: comp.bbox,
        })
        i++
      }
      notes.push(`${components.length} alag objects mile — har ek apni layer me hai.`)
    }

    if (opts.ocr) {
      try {
        const textLayers = await ocrTextLayers(
          input.dataUrl,
          opts.ocrLang,
          w,
          h,
          onProgress,
        )
        layers.push(...textLayers)
        if (textLayers.length === 0) {
          notes.push('OCR me koi saaf text nahi mila.')
        }
      } catch {
        notes.push('OCR chal nahi paya (language data download fail ho sakta hai). Baaki layers taiyaar hain.')
      }
    }

    return { layers, notes }
  },
}

/**
 * Insert chosen Magic Layers above the original photo (same transform,
 * z-order: background first) and hide the original. Caller records one
 * undo snapshot before calling, so the whole split undoes atomically.
 */
export async function applyMagicLayers(
  canvas: Canvas,
  original: FabricImage,
  layers: MagicLayer[],
): Promise<void> {
  const index = canvas.getObjects().indexOf(original)
  const displayW = (original.width || 1) * (original.scaleX ?? 1)
  const displayH = (original.height || 1) * (original.scaleY ?? 1)
  const rect = original.getBoundingRect()

  let insertIndex = Math.max(0, index)
  for (const layer of layers) {
    if (layer.kind === 'text' && layer.text) {
      const fontSize = Math.max(12, layer.bbox.h * displayH * 0.85)
      const textbox = buildText(layer.text, {
        left: rect.left + layer.bbox.x * rect.width,
        top: rect.top + layer.bbox.y * rect.height,
        originX: 'left',
        originY: 'top',
        width: Math.max(60, layer.bbox.w * rect.width),
        fontSize,
        fontFamily: 'Inter',
        fontWeight: '600',
        fill: '#1e1b2e',
        angle: original.angle ?? 0,
      })
      ensureMeta(textbox, layer.name)
      applySelectionStyle(textbox)
      canvas.insertAt(insertIndex++, textbox)
    } else if (layer.dataUrl) {
      const img = await FabricImage.fromURL(layer.dataUrl)
      img.set({
        left: original.left,
        top: original.top,
        originX: original.originX,
        originY: original.originY,
        angle: original.angle,
        flipX: original.flipX,
        flipY: original.flipY,
        opacity: original.opacity,
        scaleX: displayW / (img.width || 1),
        scaleY: displayH / (img.height || 1),
      })
      ensureMeta(img, layer.name)
      applySelectionStyle(img)
      img.setCoords()
      canvas.insertAt(insertIndex++, img)
    }
  }

  original.set({ visible: false })
  canvas.discardActiveObject()
  canvas.requestRenderAll()
}
