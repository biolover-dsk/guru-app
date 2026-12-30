import { Gradient, type Canvas, type FabricObject } from 'fabric'
import {
  applySelectionStyle,
  createCanvas,
  disposeCanvas,
  ensureMeta,
  serializeCanvas,
} from './engine'
import { buildImage, buildShape, buildText, type ShapeKind } from './objects'
import { makeThumbnail } from './export'
import { createDesign, type DesignDocument } from '../types/design'

/**
 * Declarative template blueprints. Coordinates are fractions (0..1) of the
 * template size so a template can be previewed at any scale and applied to
 * its native canvas size. x/y is the element centre.
 */
export type TemplateCategory =
  | 'Social'
  | 'Video'
  | 'Presentation'
  | 'Print'
  | 'Business'

export interface TemplateElement {
  kind: 'shape' | 'text' | 'image'
  name: string
  x: number
  y: number
  /** width/height as fractions of canvas width/height */
  w: number
  h?: number
  angle?: number
  opacity?: number
  // shape
  shape?: ShapeKind
  fill?: string
  /** [from, to] linear gradient (shape/image placeholder) */
  gradient?: [string, string]
  rx?: number
  stroke?: string
  strokeWidth?: number
  // text
  text?: string
  fontSize?: number // fraction of canvas width
  fontFamily?: string
  fontWeight?: string
  textAlign?: 'left' | 'center' | 'right'
  // image
  src?: string
}

export interface GuruTemplate {
  id: string
  name: string
  category: TemplateCategory
  width: number
  height: number
  background: string
  description: string
  elements: TemplateElement[]
}

const el = (e: TemplateElement): TemplateElement => e

export const GURU_TEMPLATES: GuruTemplate[] = [
  {
    id: 'ig-sale-post',
    name: 'IG Sale Post',
    category: 'Social',
    width: 1080,
    height: 1080,
    background: '#7c3aed',
    description: 'Dhamakedar sale announcement',
    elements: [
      el({ kind: 'shape', name: 'Background', x: 0.5, y: 0.5, w: 1, h: 1, shape: 'rect', gradient: ['#7c3aed', '#db2777'] }),
      el({ kind: 'shape', name: 'Circle accent', x: 0.88, y: 0.12, w: 0.42, h: 0.42, shape: 'circle', fill: '#ffffff', opacity: 0.18 }),
      el({ kind: 'shape', name: 'Circle accent 2', x: 0.08, y: 0.92, w: 0.36, h: 0.36, shape: 'circle', fill: '#facc15', opacity: 0.35 }),
      el({ kind: 'text', name: 'Sale badge', x: 0.5, y: 0.2, w: 0.7, text: '🔥 BIG SALE 🔥', fontSize: 0.055, fontFamily: 'Poppins', fontWeight: '700', fill: '#facc15', textAlign: 'center' }),
      el({ kind: 'text', name: 'Heading', x: 0.5, y: 0.42, w: 0.9, text: '50% OFF', fontSize: 0.19, fontFamily: 'Poppins', fontWeight: '800', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'text', name: 'Subheading', x: 0.5, y: 0.6, w: 0.8, text: 'Sab kuch aadhe daam par!\nSirf aaj ke liye', fontSize: 0.045, fontFamily: 'Inter', fontWeight: '600', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'shape', name: 'Button', x: 0.5, y: 0.8, w: 0.52, h: 0.09, shape: 'roundedRect', fill: '#ffffff', rx: 60 }),
      el({ kind: 'text', name: 'Button text', x: 0.5, y: 0.8, w: 0.5, text: 'ABHI ORDER KARO', fontSize: 0.04, fontFamily: 'Poppins', fontWeight: '700', fill: '#7c3aed', textAlign: 'center' }),
    ],
  },
  {
    id: 'minimal-quote',
    name: 'Minimal Quote',
    category: 'Social',
    width: 1080,
    height: 1080,
    background: '#faf7f2',
    description: 'Saaf-suthra motivational quote',
    elements: [
      el({ kind: 'shape', name: 'Line top', x: 0.5, y: 0.22, w: 0.16, h: 0.006, shape: 'rect', fill: '#b45309' }),
      el({ kind: 'text', name: 'Quote mark', x: 0.5, y: 0.34, w: 0.3, text: '“', fontSize: 0.16, fontFamily: 'Playfair Display', fontWeight: '900', fill: '#d6c7b2', textAlign: 'center' }),
      el({ kind: 'text', name: 'Quote', x: 0.5, y: 0.52, w: 0.82, text: 'Mehnat itni khamoshi se karo\nki safalta shor macha de.', fontSize: 0.058, fontFamily: 'Playfair Display', fontWeight: '700', fill: '#292524', textAlign: 'center' }),
      el({ kind: 'text', name: 'Author', x: 0.5, y: 0.72, w: 0.6, text: '— GURU', fontSize: 0.032, fontFamily: 'Inter', fontWeight: '600', fill: '#78716c', textAlign: 'center' }),
      el({ kind: 'shape', name: 'Line bottom', x: 0.5, y: 0.8, w: 0.16, h: 0.006, shape: 'rect', fill: '#b45309' }),
    ],
  },
  {
    id: 'ig-story-yoga',
    name: 'IG Story — Yoga Class',
    category: 'Social',
    width: 1080,
    height: 1920,
    background: '#0d9488',
    description: 'Story / Reel cover, yoga class ke liye',
    elements: [
      el({ kind: 'shape', name: 'Background', x: 0.5, y: 0.5, w: 1, h: 1, shape: 'rect', gradient: ['#0d9488', '#134e4a'] }),
      el({ kind: 'shape', name: 'Sun circle', x: 0.5, y: 0.3, w: 0.62, h: 0.35, shape: 'circle', fill: '#facc15', opacity: 0.9 }),
      el({ kind: 'text', name: 'Emoji', x: 0.5, y: 0.3, w: 0.5, text: '🧘', fontSize: 0.24, fontFamily: 'Inter', textAlign: 'center' }),
      el({ kind: 'text', name: 'Heading', x: 0.5, y: 0.55, w: 0.9, text: 'YOGA CLASS', fontSize: 0.11, fontFamily: 'Poppins', fontWeight: '800', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'text', name: 'Subheading', x: 0.5, y: 0.64, w: 0.85, text: 'Roz subah 6 baje\nOnline + Offline', fontSize: 0.045, fontFamily: 'Inter', fontWeight: '600', fill: '#ccfbf1', textAlign: 'center' }),
      el({ kind: 'shape', name: 'Button', x: 0.5, y: 0.82, w: 0.62, h: 0.055, shape: 'roundedRect', fill: '#facc15', rx: 60 }),
      el({ kind: 'text', name: 'Button text', x: 0.5, y: 0.82, w: 0.6, text: 'FREE TRIAL LO', fontSize: 0.042, fontFamily: 'Poppins', fontWeight: '700', fill: '#134e4a', textAlign: 'center' }),
      el({ kind: 'text', name: 'Handle', x: 0.5, y: 0.93, w: 0.8, text: '@your.handle', fontSize: 0.034, fontFamily: 'Inter', fill: '#99f6e4', textAlign: 'center' }),
    ],
  },
  {
    id: 'youtube-thumbnail',
    name: 'YouTube Thumbnail',
    category: 'Video',
    width: 1280,
    height: 720,
    background: '#111827',
    description: 'Click-wala bold thumbnail',
    elements: [
      el({ kind: 'shape', name: 'Background', x: 0.5, y: 0.5, w: 1, h: 1, shape: 'rect', gradient: ['#111827', '#7c2d12'] }),
      el({ kind: 'shape', name: 'Photo placeholder', x: 0.76, y: 0.5, w: 0.44, h: 0.92, shape: 'roundedRect', gradient: ['#f59e0b', '#dc2626'], rx: 28 }),
      el({ kind: 'text', name: 'Photo hint', x: 0.76, y: 0.5, w: 0.4, text: '📸\nApni photo\nyahan lagao', fontSize: 0.045, fontFamily: 'Poppins', fontWeight: '700', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'text', name: 'Heading', x: 0.28, y: 0.36, w: 0.52, text: 'YE GALTI\nMAT KARNA!', fontSize: 0.105, fontFamily: 'Montserrat', fontWeight: '800', fill: '#ffffff', textAlign: 'left' }),
      el({ kind: 'shape', name: 'Underline', x: 0.24, y: 0.62, w: 0.4, h: 0.03, shape: 'rect', fill: '#facc15' }),
      el({ kind: 'text', name: 'Subheading', x: 0.28, y: 0.76, w: 0.5, text: 'Poora sach is video me 👀', fontSize: 0.042, fontFamily: 'Inter', fontWeight: '600', fill: '#e5e7eb', textAlign: 'left' }),
    ],
  },
  {
    id: 'presentation-title',
    name: 'Presentation Title',
    category: 'Presentation',
    width: 1920,
    height: 1080,
    background: '#1e1b2e',
    description: '16:9 title slide',
    elements: [
      el({ kind: 'shape', name: 'Background', x: 0.5, y: 0.5, w: 1, h: 1, shape: 'rect', gradient: ['#1e1b2e', '#4c1d95'] }),
      el({ kind: 'shape', name: 'Accent bar', x: 0.09, y: 0.5, w: 0.012, h: 0.52, shape: 'rect', fill: '#f472b6' }),
      el({ kind: 'text', name: 'Kicker', x: 0.42, y: 0.3, w: 0.62, text: 'B.TECH PROJECT', fontSize: 0.026, fontFamily: 'Inter', fontWeight: '700', fill: '#f9a8d4', textAlign: 'left' }),
      el({ kind: 'text', name: 'Heading', x: 0.46, y: 0.47, w: 0.7, text: 'GURU — Design App', fontSize: 0.062, fontFamily: 'Poppins', fontWeight: '800', fill: '#ffffff', textAlign: 'left' }),
      el({ kind: 'text', name: 'Subheading', x: 0.42, y: 0.62, w: 0.62, text: 'Canva jaisa editor, sab kuch free —\nBG Remove, Magic Layers aur bhi bahut kuch.', fontSize: 0.024, fontFamily: 'Inter', fill: '#ddd6fe', textAlign: 'left' }),
      el({ kind: 'text', name: 'Footer', x: 0.42, y: 0.85, w: 0.62, text: 'Apna naam · Roll No. · Branch', fontSize: 0.02, fontFamily: 'Inter', fill: '#a5b4fc', textAlign: 'left' }),
    ],
  },
  {
    id: 'a4-poster',
    name: 'A4 Poster',
    category: 'Print',
    width: 1240,
    height: 1754,
    background: '#ffffff',
    description: 'Print-ready poster / flyer',
    elements: [
      el({ kind: 'shape', name: 'Header band', x: 0.5, y: 0.11, w: 1, h: 0.22, shape: 'rect', gradient: ['#ea580c', '#db2777'] }),
      el({ kind: 'text', name: 'Heading', x: 0.5, y: 0.11, w: 0.9, text: 'GRAND OPENING', fontSize: 0.085, fontFamily: 'Poppins', fontWeight: '800', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'text', name: 'Emoji', x: 0.5, y: 0.34, w: 0.5, text: '🎉', fontSize: 0.16, fontFamily: 'Inter', textAlign: 'center' }),
      el({ kind: 'text', name: 'Body', x: 0.5, y: 0.55, w: 0.84, text: 'Nayi dukaan khul gayi hai!\nPehle 100 grahakon ko\nkhaas tohfa bilkul free.', fontSize: 0.042, fontFamily: 'Inter', fontWeight: '600', fill: '#1e1b2e', textAlign: 'center' }),
      el({ kind: 'shape', name: 'Info box', x: 0.5, y: 0.76, w: 0.8, h: 0.14, shape: 'roundedRect', fill: '#fff7ed', rx: 24, stroke: '#ea580c', strokeWidth: 3 }),
      el({ kind: 'text', name: 'Info', x: 0.5, y: 0.76, w: 0.76, text: '📍 Apna address yahan likho\n📞 98765 43210', fontSize: 0.036, fontFamily: 'Inter', fontWeight: '600', fill: '#9a3412', textAlign: 'center' }),
      el({ kind: 'text', name: 'Footer', x: 0.5, y: 0.93, w: 0.8, text: 'Sabka swagat hai 🙏', fontSize: 0.034, fontFamily: 'Caveat', fontWeight: '700', fill: '#db2777', textAlign: 'center' }),
    ],
  },
  {
    id: 'business-card',
    name: 'Business Card',
    category: 'Business',
    width: 1050,
    height: 600,
    background: '#ffffff',
    description: 'Visiting card, print size',
    elements: [
      el({ kind: 'shape', name: 'Side band', x: 0.06, y: 0.5, w: 0.12, h: 1, shape: 'rect', gradient: ['#7c3aed', '#db2777'] }),
      el({ kind: 'text', name: 'Logo letter', x: 0.06, y: 0.5, w: 0.1, text: 'G', fontSize: 0.09, fontFamily: 'Poppins', fontWeight: '800', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'text', name: 'Name', x: 0.55, y: 0.3, w: 0.72, text: 'Apna Naam', fontSize: 0.075, fontFamily: 'Poppins', fontWeight: '800', fill: '#1e1b2e', textAlign: 'left' }),
      el({ kind: 'text', name: 'Role', x: 0.55, y: 0.45, w: 0.72, text: 'Founder · GURU Studio', fontSize: 0.036, fontFamily: 'Inter', fontWeight: '600', fill: '#7c3aed', textAlign: 'left' }),
      el({ kind: 'shape', name: 'Divider', x: 0.42, y: 0.58, w: 0.46, h: 0.008, shape: 'rect', fill: '#e9d5ff' }),
      el({ kind: 'text', name: 'Contact', x: 0.55, y: 0.76, w: 0.72, text: '📞 98765 43210   ✉️ hello@guru.app\n📍 Apna sheher, Bharat', fontSize: 0.032, fontFamily: 'Inter', fill: '#4b4560', textAlign: 'left' }),
    ],
  },
  {
    id: 'birthday-post',
    name: 'Birthday Post',
    category: 'Social',
    width: 1080,
    height: 1080,
    background: '#fdf2f8',
    description: 'Janamdin ki badhai wala post',
    elements: [
      el({ kind: 'shape', name: 'Background', x: 0.5, y: 0.5, w: 1, h: 1, shape: 'rect', gradient: ['#fdf2f8', '#fce7f3'] }),
      el({ kind: 'text', name: 'Balloons', x: 0.5, y: 0.16, w: 0.9, text: '🎈 🎉 🎈', fontSize: 0.09, fontFamily: 'Inter', textAlign: 'center' }),
      el({ kind: 'text', name: 'Heading', x: 0.5, y: 0.38, w: 0.92, text: 'Happy Birthday!', fontSize: 0.105, fontFamily: 'Caveat', fontWeight: '700', fill: '#db2777', textAlign: 'center' }),
      el({ kind: 'text', name: 'Cake', x: 0.5, y: 0.58, w: 0.5, text: '🎂', fontSize: 0.17, fontFamily: 'Inter', textAlign: 'center' }),
      el({ kind: 'text', name: 'Name', x: 0.5, y: 0.78, w: 0.85, text: 'Pyare Dost', fontSize: 0.06, fontFamily: 'Poppins', fontWeight: '700', fill: '#831843', textAlign: 'center' }),
      el({ kind: 'text', name: 'Wish', x: 0.5, y: 0.88, w: 0.85, text: 'Tumhari zindagi khushiyon se bhari rahe ✨', fontSize: 0.034, fontFamily: 'Inter', fill: '#9d174d', textAlign: 'center' }),
    ],
  },
  {
    id: 'diwali-sale',
    name: 'Diwali Sale',
    category: 'Social',
    width: 1080,
    height: 1080,
    background: '#451a03',
    description: 'Tyohar wali sale post',
    elements: [
      el({ kind: 'shape', name: 'Background', x: 0.5, y: 0.5, w: 1, h: 1, shape: 'rect', gradient: ['#451a03', '#7c2d12'] }),
      el({ kind: 'text', name: 'Diyas', x: 0.5, y: 0.14, w: 0.9, text: '🪔 ✨ 🪔', fontSize: 0.085, fontFamily: 'Inter', textAlign: 'center' }),
      el({ kind: 'text', name: 'Heading', x: 0.5, y: 0.36, w: 0.92, text: 'DIWALI SALE', fontSize: 0.115, fontFamily: 'Playfair Display', fontWeight: '900', fill: '#fbbf24', textAlign: 'center' }),
      el({ kind: 'text', name: 'Offer', x: 0.5, y: 0.54, w: 0.85, text: '70% TAK KI CHHOOT', fontSize: 0.06, fontFamily: 'Poppins', fontWeight: '800', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'text', name: 'Subheading', x: 0.5, y: 0.66, w: 0.82, text: 'Roshni ka tyohar, bachat ke saath!\nOffer sirf kuch din ke liye', fontSize: 0.038, fontFamily: 'Inter', fill: '#fed7aa', textAlign: 'center' }),
      el({ kind: 'shape', name: 'Button', x: 0.5, y: 0.84, w: 0.52, h: 0.09, shape: 'roundedRect', fill: '#f59e0b', rx: 60 }),
      el({ kind: 'text', name: 'Button text', x: 0.5, y: 0.84, w: 0.5, text: 'SHOP NOW', fontSize: 0.04, fontFamily: 'Poppins', fontWeight: '700', fill: '#451a03', textAlign: 'center' }),
    ],
  },
  {
    id: 'gym-poster',
    name: 'Gym / Fitness Post',
    category: 'Social',
    width: 1080,
    height: 1350,
    background: '#09090b',
    description: 'Portrait fitness motivation',
    elements: [
      el({ kind: 'shape', name: 'Background', x: 0.5, y: 0.5, w: 1, h: 1, shape: 'rect', gradient: ['#09090b', '#27272a'] }),
      el({ kind: 'shape', name: 'Slash', x: 0.5, y: 0.24, w: 1.1, h: 0.02, shape: 'rect', fill: '#84cc16', angle: -6 }),
      el({ kind: 'text', name: 'Emoji', x: 0.5, y: 0.16, w: 0.5, text: '💪', fontSize: 0.14, fontFamily: 'Inter', textAlign: 'center' }),
      el({ kind: 'text', name: 'Heading', x: 0.5, y: 0.42, w: 0.92, text: 'NO PAIN\nNO GAIN', fontSize: 0.13, fontFamily: 'Montserrat', fontWeight: '800', fill: '#ffffff', textAlign: 'center' }),
      el({ kind: 'text', name: 'Subheading', x: 0.5, y: 0.62, w: 0.85, text: 'Roz ki mehnat hi asli taakat hai.\nAaj se shuru karo!', fontSize: 0.04, fontFamily: 'Inter', fontWeight: '600', fill: '#d4d4d8', textAlign: 'center' }),
      el({ kind: 'shape', name: 'Button', x: 0.5, y: 0.8, w: 0.6, h: 0.07, shape: 'roundedRect', fill: '#84cc16', rx: 20 }),
      el({ kind: 'text', name: 'Button text', x: 0.5, y: 0.8, w: 0.58, text: 'JOIN GYM — ₹999/MAHINA', fontSize: 0.038, fontFamily: 'Poppins', fontWeight: '700', fill: '#09090b', textAlign: 'center' }),
      el({ kind: 'text', name: 'Footer', x: 0.5, y: 0.92, w: 0.8, text: '@your.gym', fontSize: 0.032, fontFamily: 'Inter', fill: '#a1a1aa', textAlign: 'center' }),
    ],
  },
]

export const TEMPLATE_CATEGORIES: ('All' | TemplateCategory)[] = [
  'All',
  'Social',
  'Video',
  'Presentation',
  'Print',
  'Business',
]

function gradientFill(
  colors: [string, string],
  w: number,
  h: number,
): Gradient<'linear'> {
  return new Gradient({
    type: 'linear',
    coords: { x1: 0, y1: 0, x2: w, y2: h },
    colorStops: [
      { offset: 0, color: colors[0] },
      { offset: 1, color: colors[1] },
    ],
  })
}

async function buildElement(
  template: GuruTemplate,
  e: TemplateElement,
): Promise<FabricObject> {
  const W = template.width
  const H = template.height
  const common: Record<string, unknown> = {
    left: e.x * W,
    top: e.y * H,
    originX: 'center',
    originY: 'center',
    angle: e.angle ?? 0,
    opacity: e.opacity ?? 1,
  }
  let obj: FabricObject
  if (e.kind === 'text') {
    obj = buildText(e.text ?? '', {
      ...common,
      width: e.w * W,
      fontSize: Math.round((e.fontSize ?? 0.04) * W),
      fontFamily: e.fontFamily ?? 'Inter',
      fontWeight: e.fontWeight ?? '400',
      fill: e.fill ?? '#1e1b2e',
      textAlign: e.textAlign ?? 'center',
    })
  } else if (e.kind === 'image' && e.src) {
    obj = await buildImage(e.src, common)
    const scale = Math.max(
      (e.w * W) / (obj.width || 1),
      ((e.h ?? e.w) * H) / (obj.height || 1),
    )
    obj.set({ scaleX: scale, scaleY: scale })
  } else {
    const w = e.w * W
    const h = (e.h ?? e.w) * H
    const shape = e.shape ?? 'rect'
    const props: Record<string, unknown> = {
      ...common,
      fill: e.gradient
        ? gradientFill(e.gradient, w, h)
        : (e.fill ?? '#7c3aed'),
      stroke: e.stroke ?? '',
      strokeWidth: e.strokeWidth ?? 0,
    }
    if (shape === 'circle') {
      props.radius = Math.min(w, h) / 2
      props.scaleX = w / Math.min(w, h)
      props.scaleY = h / Math.min(w, h)
    } else if (shape === 'line') {
      Object.assign(props, { x1: -w / 2, y1: 0, x2: w / 2, y2: 0 })
    } else {
      props.width = w
      props.height = h
      if (shape === 'roundedRect') {
        props.rx = e.rx ?? 24
        props.ry = e.rx ?? 24
      }
    }
    obj = buildShape(shape, props)
  }
  ensureMeta(obj, e.name)
  if (e.name === 'Background') {
    ;(obj as FabricObject & { guruRole?: string }).guruRole = 'background'
  }
  applySelectionStyle(obj)
  return obj
}

/**
 * Replace the canvas content with a template (sets size + background).
 * Caller records history / marks dirty / syncs store dimensions.
 */
export async function applyTemplateToCanvas(
  canvas: Canvas,
  template: GuruTemplate,
): Promise<void> {
  canvas.discardActiveObject()
  canvas.setDimensions({ width: template.width, height: template.height })
  canvas.clear()
  canvas.backgroundColor = template.background
  for (const e of template.elements) {
    canvas.add(await buildElement(template, e))
  }
  canvas.requestRenderAll()
}

/** Build a saved DesignDocument from a template (offscreen render). */
export async function createDesignFromTemplate(
  template: GuruTemplate,
): Promise<DesignDocument> {
  const el = document.createElement('canvas')
  const canvas = createCanvas(el, template.width, template.height, template.background)
  try {
    await applyTemplateToCanvas(canvas, template)
    const design = createDesign(template.name, template.width, template.height, null)
    design.pages[0] = {
      ...design.pages[0],
      background: template.background,
      canvasJSON: serializeCanvas(canvas),
    }
    design.thumbnail = makeThumbnail(canvas)
    return design
  } finally {
    disposeCanvas(canvas)
  }
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Inline SVG preview markup for gallery cards (our own template data). */
export function renderTemplatePreview(template: GuruTemplate): string {
  const W = 400
  const H = Math.round((400 * template.height) / template.width)
  const defs: string[] = []
  const parts: string[] = [
    `<rect width="${W}" height="${H}" fill="${template.background}"/>`,
  ]
  template.elements.forEach((e, i) => {
    const x = e.x * W
    const y = e.y * H
    const w = e.w * W
    const h = (e.h ?? e.w) * H
    const opacity = e.opacity ?? 1
    let fill = e.fill ?? '#7c3aed'
    if (e.gradient) {
      const id = `g${i}`
      defs.push(
        `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">` +
          `<stop offset="0" stop-color="${e.gradient[0]}"/>` +
          `<stop offset="1" stop-color="${e.gradient[1]}"/></linearGradient>`,
      )
      fill = `url(#${id})`
    }
    const rotate = e.angle ? ` transform="rotate(${e.angle} ${x} ${y})"` : ''
    if (e.kind === 'text') {
      const fontSize = Math.max(7, (e.fontSize ?? 0.04) * W)
      const lines = (e.text ?? '').split('\n')
      const anchor =
        e.textAlign === 'left' ? 'start' : e.textAlign === 'right' ? 'end' : 'middle'
      const tx =
        e.textAlign === 'left' ? x - w / 2 : e.textAlign === 'right' ? x + w / 2 : x
      const startY = y - ((lines.length - 1) * fontSize * 1.15) / 2
      const tspans = lines
        .map(
          (line, li) =>
            `<tspan x="${tx}" y="${startY + li * fontSize * 1.15}">${esc(line)}</tspan>`,
        )
        .join('')
      parts.push(
        `<text font-family="${esc(e.fontFamily ?? 'Inter')}, sans-serif" ` +
          `font-size="${fontSize}" font-weight="${e.fontWeight ?? '400'}" ` +
          `fill="${e.fill ?? '#1e1b2e'}" text-anchor="${anchor}" ` +
          `dominant-baseline="middle" opacity="${opacity}"${rotate}>${tspans}</text>`,
      )
    } else if (e.shape === 'circle') {
      parts.push(
        `<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" opacity="${opacity}"${rotate}/>`,
      )
    } else if (e.shape === 'triangle') {
      parts.push(
        `<polygon points="${x},${y - h / 2} ${x - w / 2},${y + h / 2} ${x + w / 2},${y + h / 2}" fill="${fill}" opacity="${opacity}"${rotate}/>`,
      )
    } else if (e.shape === 'line') {
      parts.push(
        `<line x1="${x - w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y}" stroke="${e.stroke ?? fill}" stroke-width="${Math.max(2, e.strokeWidth ?? 3)}" opacity="${opacity}"${rotate}/>`,
      )
    } else {
      const rx = e.shape === 'roundedRect' ? Math.min(18, h / 2) : 0
      parts.push(
        `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${rx}" ` +
          `fill="${fill}" opacity="${opacity}"` +
          (e.stroke ? ` stroke="${e.stroke}" stroke-width="2"` : '') +
          `${rotate}/>`,
      )
    }
  })
  return (
    `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" ` +
    `style="width:100%;height:100%;display:block" preserveAspectRatio="xMidYMid slice">` +
    (defs.length ? `<defs>${defs.join('')}</defs>` : '') +
    parts.join('') +
    `</svg>`
  )
}
