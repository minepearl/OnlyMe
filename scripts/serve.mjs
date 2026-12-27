import http from 'node:http'
import { readFile } from 'node:fs/promises'
const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', xml: 'application/xml', txt: 'text/plain' }
const base = new URL('../dist/', import.meta.url), port = process.env.PORT ?? 4173
http.createServer(async (q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1) || 'index.html'
  const file = new URL(encodeURI(p), base)
  if (!file.href.startsWith(base.href)) return s.writeHead(403).end()
  try { const b = await readFile(file); s.writeHead(200, { 'content-type': types[p.split('.').pop()] ?? 'application/octet-stream' }).end(b) }
  catch { s.writeHead(404, { 'content-type': types.html }).end(await readFile(new URL('404.html', base)).catch(() => '404')) }
}).listen(port, () => console.log(`http://localhost:${port}`))
