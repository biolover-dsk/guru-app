import type { Canvas } from 'fabric'
import { jsPDF } from 'jspdf'
import { saveFile } from '../platform/saveFile'

export type ExportFormat = 'png' | 'jpg' | 'svg' | 'pdf'

export interface ExportOptions {
  format: ExportFormat
  scale: 1 | 2 | 3
  transparent: boolean
  title: string
}

const safeName = (title: string) =>
  (title.trim() || 'guru-design').replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') ||
  'guru-design'

/**
 * Export the design at full resolution: reset viewport transform and
 * deselect first so zoom/selection never leak into the output.
 */
export async function exportDesign(
  canvas: Canvas,
  opts: ExportOptions,
): Promise<void> {
  const prevVpt = [...(canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0])]
  const prevBg = canvas.backgroundColor
  canvas.discardActiveObject()
  canvas.setViewportTransform([1, 0, 0, 1, 0, 0])
  if (opts.transparent && opts.format === 'png') {
    canvas.backgroundColor = ''
  }
  canvas.requestRenderAll()

  try {
    const name = safeName(opts.title)
    if (opts.format === 'svg') {
      const svg = canvas.toSVG()
      await saveFile({
        filename: `${name}.svg`,
        dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      })
      return
    }
    const dataUrl = canvas.toDataURL({
      format: opts.format === 'jpg' ? 'jpeg' : 'png',
      quality: 0.95,
      multiplier: opts.scale,
    })
    if (opts.format === 'pdf') {
      const w = (canvas.width ?? 1080) * opts.scale
      const h = (canvas.height ?? 1080) * opts.scale
      const pdf = new jsPDF({
        orientation: (w >= h ? 'landscape' : 'portrait') as 'landscape' | 'portrait',
        unit: 'px' as const,
        format: [w, h] as [number, number],
        hotfixes: ['px_scaling'],
      })
      pdf.addImage(dataUrl, 'PNG', 0, 0, w, h)
      const blob = pdf.output('blob')
      await saveFile({ filename: `${name}.pdf`, blob })
      return
    }
    await saveFile({
      filename: `${name}.${opts.format}`,
      dataUrl,
    })
  } finally {
    canvas.backgroundColor = prevBg
    canvas.setViewportTransform(
      prevVpt as [number, number, number, number, number, number],
    )
    canvas.requestRenderAll()
  }
}

/** Small JPEG thumbnail data URL for the dashboard / autosave. */
export function makeThumbnail(canvas: Canvas, maxWidth = 480): string | null {
  try {
    const prevVpt = [...(canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0])]
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0])
    const multiplier = Math.min(1, maxWidth / (canvas.width ?? maxWidth))
    const url = canvas.toDataURL({ format: 'jpeg', quality: 0.7, multiplier })
    canvas.setViewportTransform(
      prevVpt as [number, number, number, number, number, number],
    )
    canvas.requestRenderAll()
    return url
  } catch {
    return null
  }
}

import { StaticCanvas } from 'fabric'
import JSZip from 'jszip'
import type { DesignPage } from '../types/design'
import { loadCanvasJSON } from './engine'

export interface MultiExportOptions extends ExportOptions {
  scope: 'current' | 'all'
  currentIndex: number
}

/** Render one page offscreen (StaticCanvas) — export never touches editor. */
async function renderPage(page: DesignPage, opts: ExportOptions): Promise<{ dataUrl?: string; svg?: string }> {
  const el = document.createElement('canvas')
  const sc = new StaticCanvas(el, { width: page.width, height: page.height, backgroundColor: page.background })
  try {
    await loadCanvasJSON(sc as never, page.canvasJSON, page.background)
    if (opts.transparent && opts.format === 'png') sc.backgroundColor = ''
    sc.requestRenderAll()
    if (opts.format === 'svg') return { svg: sc.toSVG() }
    return { dataUrl: sc.toDataURL({ format: opts.format === 'jpg' ? 'jpeg' : 'png', quality: 0.95, multiplier: opts.scale }) }
  } finally {
    sc.dispose().catch(() => undefined)
  }
}

/**
 * Multi-page export:
 * - PDF: one file, one PDF page per design page.
 * - PNG/JPG/SVG all pages: ZIP (JSZip) via saveFile.
 * - Current page: single file.
 */
export async function exportPages(pages: DesignPage[], opts: MultiExportOptions): Promise<void> {
  await document.fonts.ready
  const selected = opts.scope === 'all' ? pages : [pages[opts.currentIndex] ?? pages[0]]
  const name = safeName(opts.title)
  if (opts.format === 'pdf') {
    let pdf: jsPDF | null = null
    for (const page of selected) {
      const { dataUrl } = await renderPage(page, opts)
      const w = page.width * opts.scale, h = page.height * opts.scale
      const orient = (w >= h ? 'landscape' : 'portrait') as 'landscape' | 'portrait'
      if (!pdf) pdf = new jsPDF({ orientation: orient, unit: 'px', format: [w, h], hotfixes: ['px_scaling'] })
      else pdf.addPage([w, h], orient)
      pdf.addImage(dataUrl as string, 'PNG', 0, 0, w, h)
    }
    if (pdf) await saveFile({ filename: `${name}.pdf`, blob: pdf.output('blob') })
    return
  }
  if (selected.length === 1) {
    const r = await renderPage(selected[0], opts)
    if (opts.format === 'svg') {
      await saveFile({ filename: `${name}.svg`, dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(r.svg ?? '')}` })
    } else {
      await saveFile({ filename: `${name}.${opts.format}`, dataUrl: r.dataUrl })
    }
    return
  }
  const zip = new JSZip()
  for (let i = 0; i < selected.length; i++) {
    const r = await renderPage(selected[i], opts)
    const ext = opts.format
    if (ext === 'svg') zip.file(`${name}-page-${i + 1}.svg`, r.svg ?? '')
    else zip.file(`${name}-page-${i + 1}.${ext}`, (r.dataUrl ?? '').split(',')[1] ?? '', { base64: true })
  }
  const blob = await zip.generateAsync({ type: 'blob' })
  await saveFile({ filename: `${name}-pages.zip`, blob, mimeType: 'application/zip' })
}
