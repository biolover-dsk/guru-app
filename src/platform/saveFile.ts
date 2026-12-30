import { isNative } from './isNative'

export interface SaveFileInput {
  filename: string
  /** data: URL (image/pdf/svg) */
  dataUrl?: string
  blob?: Blob
  text?: string
  mimeType?: string
}

function dataUrlToBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',')
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  let binary = ''
  const bytes = new Uint8Array(buf)
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/**
 * Save/share a file.
 * Web: browser download. Android (Capacitor): write to Documents
 * via Filesystem, then open the native Share sheet.
 */
export async function saveFile(input: SaveFileInput): Promise<void> {
  const { filename } = input

  if (isNative()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ])
    let base64: string
    if (input.dataUrl) {
      base64 = input.dataUrl.startsWith('data:')
        ? dataUrlToBase64(input.dataUrl)
        : btoa(unescape(encodeURIComponent(input.dataUrl)))
    } else if (input.blob) {
      base64 = await blobToBase64(input.blob)
    } else {
      base64 = btoa(unescape(encodeURIComponent(input.text ?? '')))
    }
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Documents,
      recursive: true,
    })
    await Share.share({ title: filename, url: written.uri })
    return
  }

  // Web download
  let url: string
  let revoke = false
  if (input.dataUrl) {
    url = input.dataUrl
  } else if (input.blob) {
    url = URL.createObjectURL(input.blob)
    revoke = true
  } else {
    url = URL.createObjectURL(
      new Blob([input.text ?? ''], { type: input.mimeType ?? 'text/plain' }),
    )
    revoke = true
  }
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  if (revoke) setTimeout(() => URL.revokeObjectURL(url), 4000)
}
