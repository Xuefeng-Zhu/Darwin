import http from 'node:http'
import {
  cpSync,
  existsSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  createReadStream,
  statSync,
} from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { newRun, run } from './engine/lab.mjs'
import { base, presets, goals } from './engine/variants.mjs'
import { scenarios } from './engine/check.mjs'
import { hasKey } from './engine/nexus.mjs'
const port = Number(process.env.PORT || 4387)
const host = '127.0.0.1:' + port
const origin = 'http://' + host
const dir = '.data/runs'
mkdirSync(dir, { recursive: true })
const sample = 'afc3519d-d621-4c0f-8e2f-78c74afcf71f'
if (!existsSync(dir + '/' + sample) && existsSync('example/report.json'))
  cpSync('example', dir + '/' + sample, { recursive: true })
const history = []
for (const id of readdirSync(dir)) {
  if (/^[\da-f-]{36}$/.test(id) && existsSync(dir + '/' + id + '/report.json')) {
    const exp = JSON.parse(readFileSync(dir + '/' + id + '/report.json'))
    if (existsSync(dir + '/' + id + '/replay.json'))
      exp.replay = JSON.parse(readFileSync(dir + '/' + id + '/replay.json')).verified
    history.push(exp)
  }
}
history.sort((a, b) => b.started.localeCompare(a.started))
let current = history[0]
const limit = 3
const left = () => Math.max(0, limit - history.filter((r) => r.mode === 'nexus').length)
const types = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.html': 'text/html',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
}
http
  .createServer(async (req, res) => {
    const send = (obj, status = 200) =>
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(obj))
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'; object-src 'none'; base-uri 'none'",
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (req.headers.host !== host) return send({ error: 'Local access only' }, 403)
    try {
      const url = new URL(req.url, origin),
        path = url.pathname
      if (req.method === 'POST' && path === '/api/run') {
        if (req.headers.origin !== origin || req.headers['x-darwin'] !== 'run')
          return send({ error: 'Use the local app' }, 403)
        const mode = url.searchParams.get('mode'),
          goal = url.searchParams.get('goal')
        if (!['offline', 'nexus'].includes(mode) || !Object.hasOwn(goals, goal))
          return send({ error: 'Invalid experiment' }, 400)
        if (current?.status === 'running')
          return send({ error: 'An experiment is already running' }, 409)
        if (mode === 'nexus' && (!hasKey() || !left()))
          return send({ error: 'Nexus is unavailable or run limit reached' }, 403)
        current = newRun(mode, goal)
        history.unshift(current)
        void run(current, origin).catch((err) => console.error(err.message))
        return send(current, 202)
      }
      if (req.method !== 'GET') return send({}, 405)
      if (path === '/api/state')
        return send({
          base,
          presets,
          goals,
          scenarios,
          nexus: hasKey(),
          remaining: left(),
          current,
          history: history.map(({ id, started, mode, status, winner, goal }) => ({
            id,
            started,
            mode,
            status,
            winner,
            goal,
          })),
        })
      if (path.startsWith('/api/history/'))
        return send(history.find((r) => r.id === path.split('/').pop()) || null)
      const proof = /^\/evidence\/[a-f0-9-]{36}\/[a-zA-Z]+-[a-zA-Z]+(?:-[0-9]+)?\.jpg$/.test(path)
      const root = resolve(proof ? dir : 'dist')
      const file = resolve(
        root,
        proof ? path.slice(10) : path === '/' ? 'index.html' : path.slice(1),
      )
      if (
        !file.startsWith(root + sep) ||
        !types[extname(file)] ||
        !existsSync(file) ||
        !statSync(file).isFile()
      )
        return send({}, 404)
      res.writeHead(200, { 'Content-Type': types[extname(file)] })
      createReadStream(file).pipe(res)
    } catch {
      send({ error: 'Unable to process the request' }, 500)
    }
  })
  .listen(port, '127.0.0.1', () => console.log('Darwin ready on ' + origin))
