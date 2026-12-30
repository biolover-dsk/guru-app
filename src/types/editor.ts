import type { ImageFilterState } from '../canvas/filters'

export type SideTab =
  | 'templates'
  | 'elements'
  | 'text'
  | 'uploads'
  | 'background'
  | 'layers'

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error'

export interface SelectedLayerInfo {
  id: string
  name: string
  type: string
  visible: boolean
  locked: boolean
  opacity: number
  fill: string
  stroke: string
  strokeWidth: number
  // text-only (present when type is textbox/text)
  text?: string
  fontFamily?: string
  fontSize?: number
  fontWeight?: string
  fontStyle?: string
  underline?: boolean
  textAlign?: string
  lineHeight?: number
  charSpacing?: number
  shadowOn?: boolean
  selectionCount?: number
  // image-only
  guruFilters?: ImageFilterState
}

export interface LayerListItem {
  id: string
  name: string
  type: string
  visible: boolean
  locked: boolean
}
