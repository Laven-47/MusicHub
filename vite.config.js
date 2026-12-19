import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { onRequest } from './functions/api/[endpoint].js'
import { onRequest as jamendo } from './functions/api/jamendo.js'

function mountMusicApi(server) {
  const env = loadEnv(server.config.mode, server.config.envDir, 'JAMENDO_CLIENT_ID')
  server.middlewares.use(async (req, res, next) => {
    if (!req.url.startsWith('/api/')) return next()
    try {
      const request = { method: req.method, url: 'http://localhost' + req.url }
      const handler = new URL(request.url).pathname === '/api/jamendo' ? jamendo : onRequest
      const response = await handler({ request, env })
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
