import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    // ONNX/WASM packages break under Vite pre-bundling; load them as-is.
    exclude: ['@imgly/background-removal', 'onnxruntime-web'],
  },
})
