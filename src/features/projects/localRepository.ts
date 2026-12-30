import { get, set } from 'idb-keyval'
import type { DesignDocument } from '../../types/design'
import type { DesignRepository } from './repository'

/** Legacy localStorage key (Step-2). Migrated once into IndexedDB. */
export const STORAGE_KEY = 'guru_designs_v1'
/** IndexedDB key (Step-3). IDB quota is far larger, so photos/cutouts fit. */
export const IDB_KEY = 'guru_designs_db_v1'

function readLegacy(): DesignDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as DesignDocument[]) : []
  } catch {
    return []
  }
}

let idbAvailable = true
let migration: Promise<void> | null = null

/** One-time migration: localStorage guru_designs_v1 -> IndexedDB. */
function ensureMigrated(): Promise<void> {
  if (!migration) {
    migration = (async () => {
      try {
        const existing = await get<DesignDocument[]>(IDB_KEY)
        if (existing === undefined) {
          await set(IDB_KEY, readLegacy())
        }
      } catch {
        idbAvailable = false
      }
    })()
  }
  return migration
}

async function readAll(): Promise<DesignDocument[]> {
  await ensureMigrated()
  if (!idbAvailable) return readLegacy()
  try {
    const all = await get<DesignDocument[]>(IDB_KEY)
    return Array.isArray(all) ? all : []
  } catch {
    idbAvailable = false
    return readLegacy()
  }
}

const storageError = (cause: unknown) =>
  new Error(
    'Storage full ho gaya hai. Kuch purane designs delete karo ya chhoti photo use karo.',
    { cause },
  )

async function writeAll(designs: DesignDocument[]): Promise<void> {
  await ensureMigrated()
  if (idbAvailable) {
    try {
      await set(IDB_KEY, designs)
      return
    } catch (err) {
      idbAvailable = false
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(designs))
        return
      } catch {
        throw storageError(err)
      }
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(designs))
  } catch (err) {
    throw storageError(err)
  }
}

/**
 * Downscale an image data URL for storage.
 * Alpha images (PNG/WebP cutouts) stay PNG/WebP — never JPEG.
 */
export function downscaleDataUrl(
  dataUrl: string,
  maxSize = 1200,
  quality = 0.85,
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
      if (scale >= 1 && dataUrl.length < 1_500_000) {
        resolve(dataUrl)
        return
      }
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.width * scale))
      c.height = Math.max(1, Math.round(img.height * scale))
      const ctx = c.getContext('2d')
      if (!ctx) return resolve(dataUrl)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      if (dataUrl.startsWith('data:image/webp')) {
        resolve(c.toDataURL('image/webp', 0.9))
      } else if (dataUrl.startsWith('data:image/png')) {
        const webp = c.toDataURL('image/webp', 0.9)
        resolve(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png'))
      } else {
        resolve(c.toDataURL('image/jpeg', quality))
      }
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}

export const localRepository: DesignRepository = {
  async list() {
    return (await readAll()).sort((a, b) => b.updatedAt - a.updatedAt)
  },
  async get(id) {
    return (await readAll()).find((d) => d.id === id) ?? null
  },
  async save(design) {
    const all = await readAll()
    const idx = all.findIndex((d) => d.id === design.id)
    const toSave = { ...design, updatedAt: Date.now() }
    if (idx >= 0) all[idx] = toSave
    else all.unshift(toSave)
    await writeAll(all)
  },
  async remove(id) {
    await writeAll((await readAll()).filter((d) => d.id !== id))
  },
  async rename(id, title) {
    const all = await readAll()
    const d = all.find((x) => x.id === id)
    if (d) {
      d.title = title
      d.updatedAt = Date.now()
      await writeAll(all)
    }
  },
}
