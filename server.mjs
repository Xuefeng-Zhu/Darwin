import { workspace } from './engine/live/api.mjs'
import http from 'node:http'
import {
  cpSync,
  writeFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  createReadStream,
  statSync,
} from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { newRun, run } from './engine/lab.mjs'
import { hydrogen } from './engine/projects/hydrogen/index.mjs'
import { placeTestOrder } from './engine/projects/hydrogen/ledger.mjs'
import { mono } from './engine/projects/mono/index.mjs'
import { snapshot, siteHTML, receipt, readSite } from './engine/projects/web/site.mjs'
import { webProject, navigation } from './engine/projects/web/index.mjs'
import { discover, adaptiveProject } from './engine/projects/web/adaptive.mjs'
let importing = false,
  planning = false
const planDir = '.data/plans'
mkdirSync(planDir, { recursive: true })
const { base, goals, presets, scenarios } = mono
import { hasKey } from './engine/nexus.mjs'
const port = Number(process.env.PORT || 4387)
const host = '127.0.0.1:' + port
const origin = 'http://' + host
const dir = '.data/runs'
mkdirSync(dir, { recursive: true })
const sample = 'd957535e-cc34-4a07-af44-49826139b2f5'
if (!existsSync(dir + '/' + sample) && existsSync('showcase/report.json'))
  cpSync('showcase', dir + '/' + sample, { recursive: true })
if (existsSync('hydrogen-example/report.json')) {
  const { id } = JSON.parse(readFileSync('hydrogen-example/report.json'))
  if (/^[a-f0-9-]{36}$/.test(id) && !existsSync(dir + '/' + id))
    cpSync('hydrogen-example', dir + '/' + id, { recursive: true })
}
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
const live = workspace(origin, () => importing || planning || current?.status === 'running')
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
export const server = http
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
      if (path === '/api/live' || path.startsWith('/api/live/'))
        return await live.handle(req, res, path, send)
      if (req.method === 'POST' && live.busy())
        return send({ error: 'A live experiment is running.' }, 409)
      const view = /^\/(site|destination)\/([0-9a-f-]{36})(?:\/(L\d+))?$/.exec(path)
      if (view && req.method === 'GET') {
        const site = readSite(view[2])
        const html =
          view[1] === 'site'
            ? siteHTML(site, navigation(site, JSON.parse(url.searchParams.get('design') || 'null')))
            : receipt(site, view[3])
        res.setHeader(
          'Content-Security-Policy',
          "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
        )
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html)
        return
      }
      if (req.method === 'POST' && path === '/api/hydrogen/order') {
        if (req.headers.origin !== origin || req.headers['x-darwin'] !== 'order')
          return send({ error: 'Local shop only' }, 403)
        let body = ''
        for await (const part of req) {
          body += part
          if (body.length > 3000) return send({ error: 'Order too large' }, 413)
        }
        try {
          return send(placeTestOrder(JSON.parse(body)))
        } catch {
          return send({ error: 'Test order does not match catalog or shipping rules.' }, 400)
        }
      }
      if (req.method === 'POST' && path === '/api/import') {
        if (req.headers.origin !== origin || req.headers['x-darwin'] !== 'run')
          return send({ error: 'Use the local app' }, 403)
        if (importing) return send({ error: 'Already capturing a site.' }, 409)
        importing = true
        try {
          return send(await snapshot(url.searchParams.get('url'), origin))
        } catch (e) {
          return send({ error: e.message.split('\n')[0].slice(0, 170) }, 400)
        } finally {
          importing = false
        }
      }
      if (req.method === 'POST' && ['/api/discover', '/api/launch'].includes(path)) {
        if (req.headers.origin !== origin || req.headers['x-darwin'] !== 'run')
          return send({ error: 'Use the local app' }, 403)
        if (!hasKey()) return send({ error: 'Nexus is not configured' }, 403)
        let body = ''
        req.setEncoding('utf8')
        for await (const part of req) {
          body += part
          if (body.length > 4096) return send({ error: 'Request too large' }, 413)
        }
        if (planning || current?.status === 'running')
          return send({ error: 'An experiment is already in progress.' }, 409)
        try {
          const { siteId, goal, planId, ids } = JSON.parse(body)
          if (path === '/api/discover') {
            if (typeof siteId !== 'string') throw Error()
            const site = readSite(siteId)
            planning = true
            try {
              const plan = await discover(site, goal)
              writeFileSync(planDir + '/' + plan.id + '.json', JSON.stringify(plan), {
                flag: 'wx',
                mode: 0o600,
              })
              return send(plan)
            } catch (e) {
              return send(
                { error: e.code ? 'Cannot save this plan. Check local storage.' : e.message },
                422,
              )
            } finally {
              planning = false
            }
          }
          if (typeof planId !== 'string' || !/^[a-f0-9-]{36}$/.test(planId)) throw Error()
          const plan = JSON.parse(readFileSync(planDir + '/' + planId + '.json', 'utf8'))
          const project = adaptiveProject(readSite(plan.siteId), plan, ids)
          current = newRun('nexus', 'balanced', project)
          history.unshift(current)
          void run(current, origin).catch(() => console.error('Unable to persist this experiment'))
          return send(current, 202)
        } catch {
          return send(
            { error: 'Invalid selection or missing snapshot. Discover tests again.' },
            400,
          )
        }
      }
      if (req.method === 'POST' && path === '/api/run') {
        if (req.headers.origin !== origin || req.headers['x-darwin'] !== 'run')
          return send({ error: 'Use the local app' }, 403)
        const mode = url.searchParams.get('mode'),
          goal = url.searchParams.get('goal')
        const key = url.searchParams.get('project')
        let project = mono
        try {
          if (key === 'hydrogen') project = hydrogen
          else if (key && key !== 'mono')
            project = webProject(readSite(key), url.searchParams.get('targets')?.split(',') || [])
        } catch {
          return send({ error: 'Choose one to three links from a saved page.' }, 400)
        }
        if (!['offline', 'nexus'].includes(mode) || !Object.hasOwn(project.goals, goal))
          return send({ error: 'Invalid experiment' }, 400)
        if (planning || current?.status === 'running')
          return send({ error: 'An experiment is already running' }, 409)
        if (mode === 'nexus' && !hasKey()) return send({ error: 'Nexus is not configured' }, 403)
        current = newRun(mode, goal, project)
        history.unshift(current)
        void run(current, origin).catch((err) => console.error(err.message))
        return send(current, 202)
      }
      if (req.method !== 'GET') return send({}, 405)
      if (path === '/api/state')
        return send({
          mono,
          hydrogen,
          base,
          presets,
          goals,
          scenarios,
          nexus: hasKey(),
          current,
          history: history.map(({ id, started, mode, status, winner, goal, project }) => ({
            title: project?.title || 'Mono checkout',
            projectId: project?.id || mono.id,
            objective: project?.plan?.tasks.map((t) => t.intent).join(' · '),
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
      const proof = /^\/evidence\/[a-f0-9-]{36}\/[a-zA-Z]+-[a-zA-Z0-9]+(?:-[0-9]+)?\.jpg$/.test(
        path,
      )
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
