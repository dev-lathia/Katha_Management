import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'

const buildTime = Date.now()

// Plugin to auto-generate version.json on each build
function versionFilePlugin() {
  return {
    name: 'version-file-plugin',
    buildStart() {
      const versionData = {
        buildTime,
        buildDate: new Date(buildTime).toISOString(),
        version: '1.2.0',
      }
      try {
        fs.writeFileSync('./public/version.json', JSON.stringify(versionData, null, 2))
      } catch (err) {
        console.warn('Failed to write version.json:', err)
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), versionFilePlugin()],
  define: {
    __APP_BUILD_TIME__: buildTime,
  },
  server: {
    host: true,
    port: 5173,
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor_firebase: ['firebase/app', 'firebase/firestore'],
          vendor_xlsx: ['xlsx'],
        },
      },
    },
  },
})
