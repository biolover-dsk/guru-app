import type { CanvasPreset } from '../types/design'

export const CANVAS_PRESETS: CanvasPreset[] = [
  { id: 'instagram-post', name: 'Instagram Post', width: 1080, height: 1080, description: 'Square post' },
  { id: 'instagram-story', name: 'Instagram Story', width: 1080, height: 1920, description: 'Story / Reel cover' },
  { id: 'youtube-thumbnail', name: 'YouTube Thumbnail', width: 1280, height: 720, description: 'Video thumbnail' },
  { id: 'facebook-post', name: 'Facebook Post', width: 1200, height: 630, description: 'Link / post image' },
  { id: 'presentation', name: 'Presentation', width: 1920, height: 1080, description: '16:9 slides' },
  { id: 'a4-portrait', name: 'A4 Portrait', width: 1240, height: 1754, description: 'Poster / flyer' },
  { id: 'a4-landscape', name: 'A4 Landscape', width: 1754, height: 1240, description: 'Certificate / banner' },
]

export const presetById = (id: string | null): CanvasPreset | undefined =>
  CANVAS_PRESETS.find((p) => p.id === id)
