import { FabricImage, type Canvas } from 'fabric'
import {
  applySelectionStyle,
  asGuru,
  ensureMeta,
} from '../../canvas/engine'
import { applyImageFilters, getImageFilters } from '../../canvas/filters'
import { downscaleDataUrl } from '../projects/localRepository'

export type ProgressFn = (label: string, progress: number | null) => void

export const isMobileViewport = () =>
  typeof window !== 'undefined' && window.innerWidth < 768

/** Max dimension fed to the on-device model (speed/memory on phones). */
export const aiMaxSize = () => (isMobileViewport() ? 800 : 1200)

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Photo load nahi ho payi'))
    img.src = src
  })
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Photo padh nahi paye'))
    reader.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}

/** Downscale a data URL to a PNG blob suitable for the AI model. */
export async function prepareAiInput(
  dataUrl: string,
  maxSize = aiMaxSize(),
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const small = await downscaleDataUrl(dataUrl, maxSize)
  const img = await loadImage(small)
  // Re-encode as PNG so alpha (if any) survives into the model input.
  const c = document.createElement('canvas')
  c.width = img.naturalWidth || img.width
  c.height = img.naturalHeight || img.height
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Canvas support nahi hai')
  ctx.drawImage(img, 0, 0)
  const pngUrl = c.toDataURL('image/png')
  return {
    blob: await dataUrlToBlob(pngUrl),
    dataUrl: pngUrl,
    width: c.width,
    height: c.height,
  }
}

/**
 * On-device background removal via @imgly/background-removal.
 * The model (~40MB, quint8) downloads from IMG.LY's CDN on first use and is
 * cached by the browser afterwards; inference runs fully on-device.
 */
export async function removeBackgroundBlob(
  blob: Blob,
  onProgress?: ProgressFn,
): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal')
  onProgress?.('AI model taiyaar ho raha hai…', null)
  return removeBackground(blob, {
    model: 'isnet_quint8',
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      const pct = total > 0 ? Math.round((current / total) * 100) : null
      onProgress?.(
        key.startsWith('fetch')
          ? 'AI model download ho raha hai (pehli baar)…'
          : 'Background hataya ja raha hai…',
        pct,
      )
    },
  })
}

/**
 * Replace a canvas image with its BG-removed cutout, preserving position,
 * scale, angle, flip, opacity, layer index, metadata and filters.
 * Caller records an undo snapshot before calling.
 */
export async function removeImageBackground(
  canvas: Canvas,
  img: FabricImage,
  onProgress?: ProgressFn,
): Promise<FabricImage> {
  const src = img.getSrc()
  if (!src) throw new Error('Photo ka source nahi mila')
  const input = await prepareAiInput(src)
  const cutoutBlob = await removeBackgroundBlob(input.blob, onProgress)
  onProgress?.('Cutout lagaya ja raha hai…', null)
  // Store as alpha WebP/PNG (never JPEG) to keep the design small.
  const cutoutUrl = await downscaleDataUrl(
    await blobToDataUrl(cutoutBlob),
    aiMaxSize(),
  )

  const replacement = await FabricImage.fromURL(cutoutUrl)
  const index = canvas.getObjects().indexOf(img)
  const meta = asGuru(img)
  const filters = getImageFilters(img)

  replacement.set({
    left: img.left,
    top: img.top,
    originX: img.originX,
    originY: img.originY,
    angle: img.angle,
    flipX: img.flipX,
    flipY: img.flipY,
    opacity: img.opacity,
    visible: img.visible,
    // Keep the same displayed size even if the cutout was downscaled.
    scaleX: ((img.width || 1) * (img.scaleX ?? 1)) / (replacement.width || 1),
    scaleY: ((img.height || 1) * (img.scaleY ?? 1)) / (replacement.height || 1),
  })
  const g = ensureMeta(replacement, meta.guruName ?? 'Photo (BG removed)')
  g.guruId = meta.guruId
  g.guruName = meta.guruName
  g.guruLocked = meta.guruLocked
  g.guruRole = meta.guruRole
  applySelectionStyle(replacement)
  applyImageFilters(replacement, filters)

  canvas.remove(img)
  canvas.insertAt(Math.max(0, index), replacement)
  canvas.setActiveObject(replacement)
  replacement.setCoords()
  canvas.requestRenderAll()
  return replacement
}
