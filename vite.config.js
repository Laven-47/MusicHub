import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { onRequest } from './functions/api/[endpoint].js'

function mountMusicApi(server) {
  server.middlewares.use(async (req, res, next) => {
    if (!req.url.startsWith('/api/')) return next()
    try {
      const request = { method: req.method, url: 'http://localhost' + req.url }
      const response = await onRequest({ request })
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(await response.text())
    } catch (error) {
      next(error)
    }
  })
}

export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'music-api',
      configureServer: mountMusicApi,
      configurePreviewServer: mountMusicApi,
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 8080,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-vendor': ['vue', 'vue-router', 'pinia'],
        },
      },
    },
  },
})
