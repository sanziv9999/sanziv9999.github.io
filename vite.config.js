import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createReadStream, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * Serves MediaPipe's WebAssembly runtime from node_modules at
 * /mediapipe/wasm/ (dev) and copies it into the build, so the 15 MB
 * runtime stays out of the repo and is self-hosted (no CDN, CSP 'self').
 * It is only downloaded when a visitor turns on hand control.
 */
function mediapipeWasm() {
  const files = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']
  const dir = new URL('./node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url)
  const prefix = '/mediapipe/wasm/'
  return {
    name: 'mediapipe-wasm',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = (req.url || '').split('?')[0].replace(prefix, '')
        if (!req.url?.startsWith(prefix) || !files.includes(name)) return next()
        res.setHeader(
          'Content-Type',
          name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
        )
        createReadStream(fileURLToPath(new URL(name, dir))).pipe(res)
      })
    },
    generateBundle() {
      for (const name of files) {
        this.emitFile({
          type: 'asset',
          fileName: `mediapipe/wasm/${name}`,
          source: readFileSync(new URL(name, dir)),
        })
      }
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), mediapipeWasm()],
  server: {
    proxy: {
      '/api/github': {
        target: 'https://api.github.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/github/, ''),
        headers: {
          'User-Agent': 'sanziv9999-portfolio',
        },
        configure: (proxy) => {
          proxy.on('proxyReq', (_proxyReq, req) => {
            const path = (req.url || '').split('?')[0]
            const allowed =
              /^\/users\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(
                path,
              ) ||
              /^\/users\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?\/repos$/.test(
                path,
              ) ||
              /^\/repos\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?\/[a-zA-Z0-9._-]{1,100}\/contributors$/.test(
                path,
              )
            if (!allowed) {
              _proxyReq.destroy()
            }
          })
        },
      },
    },
  },
})
