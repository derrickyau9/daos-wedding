// Node.js 24 | Build the invitation first, then run node server/index.mjs.
import { createReadStream, existsSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { inside, openReplies, parseReply, root, saveReply } from './replies.mjs'

const bodyLimit = 16 * 1024
const media = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ics': 'text/calendar',
  '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.wasm': 'application/wasm',
}

function respond(res, status, error) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(error ? { ok: false, error } : { ok: true }))
}

function validOrigin(headers, publicOrigin) {
  if (!headers.origin) return true // CLI clients do not usually send Origin.
  if (publicOrigin) return headers.origin === publicOrigin
  if (!headers.host) return false
  return ['http', 'https'].some(scheme => headers.origin === scheme + '://' + headers.host)
}

async function receive(req, res, db, publicOrigin) {
  if (!validOrigin(req.headers, publicOrigin)) return respond(res, 403, 'INVALID_ORIGIN')
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') return respond(res, 415, 'JSON_REQUIRED')
  if (Number(req.headers['content-length']) > bodyLimit) return respond(res, 413, 'BODY_TOO_LARGE')
  let size = 0
  const chunks = []
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > bodyLimit) {
      req.resume()
      return respond(res, 413, 'BODY_TOO_LARGE')
    }
    chunks.push(chunk)
  }
  let input
  try {
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch {
    return respond(res, 400, 'INVALID_JSON')
  }
  const reply = parseReply(input)
  if (!reply) return respond(res, 400, 'INVALID_REPLY')
  if (saveReply(db, reply) === 'conflict') return respond(res, 409, 'REQUEST_CONFLICT')
  respond(res, 200)
}

// Browsers request just the bytes needed to seek or start playing audio and video.
function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!match || (!match[1] && !match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  return start <= end ? { start, end } : null
}

async function asset(req, res, directory, path) {
  if (path === '/') path = '/index.html'
  const type = media[extname(path).toLowerCase()]
  const missing = () => respond(res, 404, 'NOT_FOUND')
  if (!type || /[\\:\0]/.test(path) || path.split('/').some(name => name.startsWith('.'))) return missing()
  const file = resolve(directory, '.' + path)
  if (!inside(directory, file) || !existsSync(file)) return missing()
  const source = realpathSync(file)
  if (!inside(realpathSync(directory), source) || media[extname(source).toLowerCase()] !== type) return missing()
  const stat = statSync(source)
  if (!stat.isFile()) return missing()
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' }
  let range
  if (req.headers.range && /^(audio|video)\//.test(type)) {
    range = byteRange(req.headers.range, stat.size)
    if (!range) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size })
      return res.end()
    }
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${stat.size}`
  }
  headers['Content-Length'] = range ? range.end - range.start + 1 : stat.size
  res.writeHead(range ? 206 : 200, headers)
  if (req.method === 'HEAD') return res.end()
  await pipeline(createReadStream(source, range), res)
}

export function createWeddingServer({
  database, directory = resolve(root, 'dist'), publicOrigin = process.env.PUBLIC_ORIGIN,
} = {}) {
  if (publicOrigin) publicOrigin = new URL(publicOrigin).origin
  const db = openReplies(database, directory)
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    try {
      let path
      try {
        path = decodeURIComponent(req.url.split('?')[0])
      } catch {
        return respond(res, 400, 'INVALID_URL')
      }
      if (path === '/api/rsvp') {
        if (req.method === 'POST') return await receive(req, res, db, publicOrigin)
        res.setHeader('Allow', 'POST')
        return respond(res, 405, 'METHOD_NOT_ALLOWED')
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD')
        return respond(res, 405, 'METHOD_NOT_ALLOWED')
      }
      if (path === '/api/health') return respond(res, 200)
      if (!path.startsWith('/') || path.startsWith('/api/')) return respond(res, 404, 'NOT_FOUND')
      await asset(req, res, directory, path)
    } catch {
      if (!res.headersSent && !res.destroyed) respond(res, 500, 'SERVICE_ERROR')
      else res.destroy()
    }
  })
  server.on('close', () => db.close())
  return server
}

if (import.meta.main ?? (process.argv[1] && resolve(process.argv[1]) === import.meta.filename)) {
  const host = process.env.HOST || '127.0.0.1'
  const port = Number(process.env.PORT || 4173)
  const server = createWeddingServer()
  server.listen(port, host, () => {
    console.log(`Wedding invitation at http://${host}:${server.address().port}`)
  })
  const stop = () => server.close()
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}
