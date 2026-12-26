// Exercise the production files at a nested GitHub Pages-style URL with no SPA rewrite.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
const root = resolve('dist')
const prefix = '/signal-lab/'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
}
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    if (!path.startsWith(prefix)) throw Error()
    const file = resolve(root, decodeURIComponent(path.slice(prefix.length)) || 'index.html')
    if (!file.startsWith(root + sep)) throw Error()
    const content = await readFile(file)
    res
      .writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
      .end(content)
  } catch {
    res.writeHead(404).end()
  }
}).listen(4177, '127.0.0.1')
