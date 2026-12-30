import { downscaleDataUrl } from '../features/projects/localRepository'
import { isNative } from './isNative'

/**
 * Open the OS image picker (works on web and in the Capacitor WebView)
 * and return a compressed data URL (max 1200px), or null if cancelled.
 */
export async function pickImage(): Promise<string | null> {
  if (isNative()) {
    try {
      const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
      const photo = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
        promptLabelHeader: 'Photo chuno',
        promptLabelPhoto: 'Gallery se lo',
        promptLabelPicture: 'Camera se lo',
        promptLabelCancel: 'Cancel',
      })
      return photo.dataUrl ? downscaleDataUrl(photo.dataUrl, 1200) : null
    } catch {
      return null // user cancelled / permission denied
    }
  }
  return pickImageWeb()
}

function pickImageWeb(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.style.display = 'none'
    document.body.appendChild(input)

    let settled = false
    const finish = (value: string | null) => {
      if (settled) return
      settled = true
      input.remove()
      resolve(value)
    }

    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return finish(null)
      const reader = new FileReader()
      reader.onload = async () => {
        const dataUrl = String(reader.result ?? '')
        finish(dataUrl ? await downscaleDataUrl(dataUrl, 1200) : null)
      }
      reader.onerror = () => finish(null)
      reader.readAsDataURL(file)
    }
    // If the picker is dismissed without choosing, focus returns to window.
    window.addEventListener(
      'focus',
      () => setTimeout(() => { if (!input.files?.length) finish(null) }, 400),
      { once: true },
    )
    input.click()
  })
}
