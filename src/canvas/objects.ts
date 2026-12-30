import {
  ActiveSelection,
  Canvas,
  Circle,
  FabricImage,
  FabricObject,
  Group,
  Line,
  Path,
  Polygon,
  Rect,
  Shadow,
  Textbox,
  Triangle,
  util,
} from 'fabric'
import {
  applyLockState,
  applySelectionStyle,
  asGuru,
  ensureMeta,
  findObject,
} from './engine'

export function placeObject(canvas: Canvas, obj: FabricObject, name: string): FabricObject {
  ensureMeta(obj, name)
  applySelectionStyle(obj)
  canvas.add(obj)
  canvas.setActiveObject(obj)
  canvas.requestRenderAll()
  return obj
}

const center = (canvas: Canvas) => ({
  left: (canvas.width ?? 1080) / 2,
  top: (canvas.height ?? 1080) / 2,
  originX: 'center' as const,
  originY: 'center' as const,
})

export function addHeading(canvas: Canvas): FabricObject {
  const w = canvas.width ?? 1080
  return placeObject(
    canvas,
    new Textbox('Heading likho', {
      ...center(canvas),
      width: Math.min(w * 0.8, 900),
      fontSize: Math.round(w * 0.07),
      fontFamily: 'Poppins',
      fontWeight: '700',
      fill: '#1e1b2e',
      textAlign: 'center',
    }),
    'Heading',
  )
}

export function addSubheading(canvas: Canvas): FabricObject {
  const w = canvas.width ?? 1080
  return placeObject(
    canvas,
    new Textbox('Subheading likho', {
      ...center(canvas),
      width: Math.min(w * 0.7, 800),
      fontSize: Math.round(w * 0.04),
      fontFamily: 'Inter',
      fontWeight: '600',
      fill: '#4b4560',
      textAlign: 'center',
    }),
    'Subheading',
  )
}

export function addBodyText(canvas: Canvas): FabricObject {
  const w = canvas.width ?? 1080
  return placeObject(
    canvas,
    new Textbox('Yahan apna text likho. Double-click karke edit karo.', {
      ...center(canvas),
      width: Math.min(w * 0.6, 700),
      fontSize: Math.round(w * 0.028),
      fontFamily: 'Inter',
      fill: '#1e1b2e',
      textAlign: 'center',
    }),
    'Body text',
  )
}

export type ShapeKind = 'rect' | 'roundedRect' | 'circle' | 'triangle' | 'line'

export function addShape(canvas: Canvas, kind: ShapeKind): FabricObject {
  const w = canvas.width ?? 1080
  const size = Math.round(w * 0.28)
  const common = { ...center(canvas), fill: '#7c3aed', stroke: '#7c3aed', strokeWidth: 0 }
  switch (kind) {
    case 'circle':
      return placeObject(canvas, new Circle({ ...common, radius: size / 2 }), 'Circle')
    case 'triangle':
      return placeObject(
        canvas,
        new Triangle({ ...common, width: size, height: size }),
        'Triangle',
      )
    case 'roundedRect':
      return placeObject(
        canvas,
        new Rect({ ...common, width: size, height: size * 0.7, rx: 32, ry: 32 }),
        'Rounded rectangle',
      )
    case 'line':
      return placeObject(
        canvas,
        new Line([0, 0, size, 0], {
          ...center(canvas),
          stroke: '#1e1b2e',
          strokeWidth: Math.max(4, Math.round(w * 0.006)),
        }),
        'Line',
      )
    default:
      return placeObject(
        canvas,
        new Rect({ ...common, width: size, height: size * 0.7 }),
        'Rectangle',
      )
  }
}

export async function addImageFromDataUrl(
  canvas: Canvas,
  dataUrl: string,
  name = 'Photo',
): Promise<FabricObject> {
  const img = await FabricImage.fromURL(dataUrl)
  const cw = canvas.width ?? 1080
  const ch = canvas.height ?? 1080
  const scale = Math.min((cw * 0.8) / (img.width || 1), (ch * 0.8) / (img.height || 1), 1)
  img.set({ ...center(canvas), scaleX: scale, scaleY: scale })
  return placeObject(canvas, img, name)
}

export async function duplicateObject(
  canvas: Canvas,
  obj: FabricObject,
): Promise<FabricObject> {
  const clone = await obj.clone()
  const g = asGuru(clone)
  g.guruId = undefined
  g.guruName = `${asGuru(obj).guruName ?? 'Layer'} copy`
  clone.set({ left: (obj.left ?? 0) + 30, top: (obj.top ?? 0) + 30 })
  return placeObject(canvas, clone, g.guruName)
}

export function deleteObject(canvas: Canvas, obj: FabricObject): void {
  canvas.remove(obj)
  canvas.discardActiveObject()
  canvas.requestRenderAll()
}

export function setLocked(canvas: Canvas, obj: FabricObject, locked: boolean): void {
  asGuru(obj).guruLocked = locked
  applyLockState(obj)
  canvas.requestRenderAll()
}

export function setVisible(canvas: Canvas, obj: FabricObject, visible: boolean): void {
  obj.set({ visible })
  if (!visible && canvas.getActiveObject() === obj) canvas.discardActiveObject()
  canvas.requestRenderAll()
}

export function bringForward(canvas: Canvas, obj: FabricObject): void {
  canvas.bringObjectForward(obj)
  canvas.requestRenderAll()
}

export function sendBackward(canvas: Canvas, obj: FabricObject): void {
  canvas.sendObjectBackwards(obj)
  canvas.requestRenderAll()
}

export function selectById(canvas: Canvas, id: string): void {
  const obj = findObject(canvas, id)
  if (obj && obj.visible !== false) {
    canvas.setActiveObject(obj)
    canvas.requestRenderAll()
  }
}

/** Build (but do not add) a shape — used by the templates engine. */
export function buildShape(
  kind: ShapeKind,
  props: Record<string, unknown>,
): FabricObject {
  switch (kind) {
    case 'circle':
      return new Circle(props as never)
    case 'triangle':
      return new Triangle(props as never)
    case 'line': {
      const { x1 = 0, y1 = 0, x2 = 100, y2 = 0, ...rest } = props as {
        x1?: number; y1?: number; x2?: number; y2?: number
      } & Record<string, unknown>
      return new Line([x1, y1, x2, y2], rest as never)
    }
    default:
      return new Rect(props as never)
  }
}

/** Build (but do not add) a textbox — used by templates / Magic Layers OCR. */
export function buildText(
  text: string,
  props: Record<string, unknown>,
): Textbox {
  return new Textbox(text, props as never)
}

/** Build (but do not add) an image from a data URL. */
export async function buildImage(
  dataUrl: string,
  props: Record<string, unknown> = {},
): Promise<FabricImage> {
  const img = await FabricImage.fromURL(dataUrl)
  img.set(props as Partial<FabricImage>)
  return img
}


/* ---------- Step-4: icon pack, align, group, clipboard ---------- */

export type IconKind = 'arrowRight'|'arrowUp'|'star'|'heart'|'bolt'|'check'|'badge'|'speech'|'crown'|'pin'|'play'|'plus'
export const ICON_PACK: { kind: IconKind; label: string; glyph: string }[] = [
  { kind:'arrowRight', label:'Arrow', glyph:'➜' }, { kind:'arrowUp', label:'Up Arrow', glyph:'⬆' },
  { kind:'star', label:'Star', glyph:'★' }, { kind:'heart', label:'Heart', glyph:'♥' },
  { kind:'bolt', label:'Bolt', glyph:'⚡' }, { kind:'check', label:'Check', glyph:'✓' },
  { kind:'badge', label:'Badge', glyph:'⬟' }, { kind:'speech', label:'Speech', glyph:'💬' },
  { kind:'crown', label:'Crown', glyph:'♛' }, { kind:'pin', label:'Pin', glyph:'📍' },
  { kind:'play', label:'Play', glyph:'▶' }, { kind:'plus', label:'Plus', glyph:'✚' },
]
const ICON_PATHS: Record<IconKind, string> = {
  arrowRight:'M0 40 L70 40 L70 15 L115 55 L70 95 L70 70 L0 70 Z',
  arrowUp:'M40 110 L40 40 L15 40 L55 0 L95 40 L70 40 L70 110 Z',
  star:'M55 0 L68 38 L108 40 L76 65 L87 105 L55 82 L23 105 L34 65 L2 40 L42 38 Z',
  heart:'M55 100 C10 65 0 40 12 20 C24 2 48 6 55 24 C62 6 86 2 98 20 C110 40 100 65 55 100 Z',
  bolt:'M65 0 L20 62 L48 62 L38 110 L92 42 L60 42 Z',
  check:'M10 58 L42 88 L102 14 L114 28 L44 108 L0 70 Z',
  badge:'M55 0 L70 14 L90 8 L94 30 L112 40 L102 58 L112 76 L94 86 L90 108 L70 102 L55 114 L40 102 L20 108 L16 86 L0 76 L10 58 L0 40 L16 30 L20 8 L40 14 Z',
  speech:'M8 8 H104 V72 H58 L34 100 V72 H8 Z',
  crown:'M4 92 L0 30 L34 56 L56 14 L78 56 L112 30 L108 92 Z',
  pin:'M56 0 C30 0 14 18 14 40 C14 72 56 112 56 112 C56 112 98 72 98 40 C98 18 82 0 56 0 Z M56 56 A17 17 0 1 1 56 22 A17 17 0 1 1 56 56 Z',
  play:'M22 8 L100 56 L22 104 Z',
  plus:'M42 0 H70 V42 H112 V70 H70 V112 H42 V70 H0 V42 H42 Z',
}
export function addIcon(canvas: Canvas, kind: IconKind): FabricObject {
  const w = canvas.width ?? 1080
  const scale = (w * 0.16) / 112
  const obj = new Path(ICON_PATHS[kind], { ...center(canvas), fill:'#7c3aed', scaleX:scale, scaleY:scale })
  return placeObject(canvas, obj, ICON_PACK.find(i=>i.kind===kind)?.label ?? 'Icon')
}
export function addPolygon(canvas: Canvas): FabricObject {
  const w = canvas.width ?? 1080; const r = w*0.13
  const pts = Array.from({length:6},(_,i)=>({x:r*Math.cos(i*Math.PI/3), y:r*Math.sin(i*Math.PI/3)}))
  return placeObject(canvas, new Polygon(pts,{...center(canvas),fill:'#0d9488'}),'Hexagon')
}

export type AlignMode = 'left'|'center'|'right'|'top'|'middle'|'bottom'
export function alignSelection(canvas: Canvas, mode: AlignMode): void {
  const objs = canvas.getActiveObjects()
  if (objs.length < 2) return
  const rects = objs.map(o=>o.getBoundingRect())
  const minX=Math.min(...rects.map(r=>r.left)), maxX=Math.max(...rects.map(r=>r.left+r.width))
  const minY=Math.min(...rects.map(r=>r.top)), maxY=Math.max(...rects.map(r=>r.top+r.height))
  objs.forEach((o,i)=>{
    const r=rects[i]; let dx=0, dy=0
    if(mode==='left')dx=minX-r.left; if(mode==='right')dx=maxX-(r.left+r.width)
    if(mode==='center')dx=(minX+maxX)/2-(r.left+r.width/2)
    if(mode==='top')dy=minY-r.top; if(mode==='bottom')dy=maxY-(r.top+r.height)
    if(mode==='middle')dy=(minY+maxY)/2-(r.top+r.height/2)
    o.set({left:(o.left??0)+dx, top:(o.top??0)+dy}); o.setCoords()
  })
  canvas.requestRenderAll()
}
export function groupSelection(canvas: Canvas): void {
  const objs = canvas.getActiveObjects()
  if (objs.length < 2) return
  canvas.discardActiveObject()
  objs.forEach(o=>canvas.remove(o))
  const group = new Group(objs)
  placeObject(canvas, group, 'Group')
}
export function ungroupSelection(canvas: Canvas): void {
  const obj = canvas.getActiveObject()
  if (!obj || obj.type !== 'group') return
  const group = obj as Group
  const children = [...group.getObjects()]
  canvas.discardActiveObject(); canvas.remove(group)
  children.forEach(c=>{ group.exitGroup(c); ensureMeta(c); applySelectionStyle(c); canvas.add(c) })
  if (children.length) canvas.setActiveObject(new ActiveSelection(children,{canvas}))
  canvas.requestRenderAll()
}

/** In-app clipboard (works across pages; survives page switch). */
let clipboardJSON: Record<string, unknown>[] | null = null
export function copySelection(canvas: Canvas): boolean {
  const objs = canvas.getActiveObjects()
  if (!objs.length) return false
  clipboardJSON = objs.map(o=>o.toObject(['guruId','guruName','guruLocked','guruFilters','guruRole']) as Record<string,unknown>)
  return true
}
export async function pasteClipboard(canvas: Canvas): Promise<boolean> {
  if (!clipboardJSON?.length) return false
  const objs = await util.enlivenObjects<FabricObject>(JSON.parse(JSON.stringify(clipboardJSON)) as never)
  objs.forEach((o: FabricObject)=>{
    const g=asGuru(o); g.guruId=undefined
    o.set({left:(o.left??0)+36, top:(o.top??0)+36})
    ensureMeta(o); applySelectionStyle(o); canvas.add(o); o.setCoords()
  })
  if (objs.length===1) canvas.setActiveObject(objs[0])
  else if (objs.length>1) canvas.setActiveObject(new ActiveSelection(objs,{canvas}))
  canvas.requestRenderAll()
  return true
}
export const textShadow = (on:boolean) => on ? new Shadow({color:'rgba(0,0,0,0.35)', blur:12, offsetX:4, offsetY:6}) : null
