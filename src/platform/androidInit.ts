import { isNative } from './isNative'
import { useEditorStore } from '../store/useEditorStore'

/**
 * Android shell polish: violet status bar + hardware back button.
 * Back priority: close modal/drawer -> editor to dashboard (autosave)
 * -> dashboard exit app.
 */
export async function initAndroid(): Promise<void> {
  if (!isNative()) return
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar')
    await StatusBar.setStyle({ style: Style.Dark })
    await StatusBar.setBackgroundColor({ color: '#7c3aed' }).catch(() => undefined)
  } catch { /* web / unsupported */ }
  try {
    const { App } = await import('@capacitor/app')
    await App.addListener('backButton', ({ canGoBack }) => {
      const s = useEditorStore.getState()
      if (s.confirmState) { s.resolveConfirm(false); return }
      if (s.exportOpen) { s.setExportOpen(false); return }
      if (s.resizeOpen) { s.setResizeOpen(false); return }
      if (s.drawerOpen) { s.setDrawerOpen(false); return }
      const inEditor = window.location.hash.startsWith('#/editor/')
      if (inEditor) {
        void s.saveNow().then(() => { window.location.hash = '#/' })
        return
      }
      if (canGoBack && window.location.hash !== '#/' && window.location.hash !== '') {
        window.history.back()
        return
      }
      void App.exitApp()
    })
  } catch { /* plugin unavailable */ }
}
