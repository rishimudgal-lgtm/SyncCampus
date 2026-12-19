import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleRequest } from './server/handler.ts'

async function studioMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
  if (req.url?.split('?')[0] !== '/api/studio') return next()
  try {
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > 4_000_000) { res.writeHead(413).end('Request too large'); return }
      chunks.push(buffer)
    }
    const headers = new Headers()
    for (const [name, value] of Object.entries(req.headers)) {
      if (value) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
    }
    const method = req.method ?? 'GET'
    const request = new Request('http://' + (req.headers.host ?? 'localhost') + req.url, {
      method, headers, ...(method === 'GET' || method === 'HEAD' ? {} : { body: Buffer.concat(chunks).toString('utf8') }),
    })
    const response = await handleRequest(request)
    res.statusCode = response.status
    response.headers.forEach((value, key) => res.setHeader(key, value))
    res.end(await response.text())
  } catch { if (!res.headersSent) res.writeHead(500); res.end('Request failed') }
}
function studioApi(): Plugin {
  return {
    name: 'synccampus-api',
    configureServer(server) { server.middlewares.use(studioMiddleware) },
    configurePreviewServer(server) { server.middlewares.use(studioMiddleware) },
  }
}
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['MONGODB_URI', 'MONGODB_DB']) {
    if (!process.env[key] && env[key]) process.env[key] = env[key]
  }
  return { base: '/', plugins: [react(), tailwindcss(), studioApi()] }
})
