import { readTask } from './import.mjs'
import { root, history, create, runLive, uuid } from './runner.mjs'
import { previewManager } from './preview.mjs'
import { bundle } from './export.mjs'
import { hasKey } from '../nexus.mjs'
import { existsSync, createReadStream } from 'node:fs'

export function workspace(origin, legacyBusy) {
  const records = history()
  for (const r of records)
    if (r.status === 'running') {
      r.status = 'stopped'
      r.issue = 'Interrupted before the local service restarted.'
    }
  const preview = previewManager()
  let active = null
  return {
    busy: () => !!active,
    async handle(req, res, path, send) {
      const [, api, base, id, op, file] = path.split('/')
      const r = uuid(id) ? records.find((row) => row.id === id) : null
      if (req.method === 'GET') {
        if (!id)
          return send({
            nexus: hasKey(),
            active: active?.r.id,
            records: records.map(
              ({
                id,
                created,
                host,
                goal,
                phase,
                status,
                winner,
                source,
                action,
                variants,
                route,
              }) => ({
                id,
                created,
                host,
                goal,
                phase,
                status,
                winner,
                action,
                source,
                score: variants.find((v) => v.id === winner)?.grade?.score,
                cover: route?.frames?.[0]?.file,
              }),
            ),
          })
        if (!r) return send({ error: 'Experiment not found.' }, 404)
        if (
          op === 'frames' &&
          file?.endsWith('.jpg') &&
          uuid(file.slice(0, -4)) &&
          existsSync(root + id + '/' + file)
        ) {
          res.writeHead(200, { 'Content-Type': 'image/jpeg' })
          return createReadStream(root + id + '/' + file).pipe(res)
        }
        if (op === 'export' && r.status !== 'running') {
          const bytes = bundle(r)
          return res
            .writeHead(200, {
              'Content-Type': 'application/zip',
              'Content-Disposition': 'attachment; filename="Darwin-' + r.id + '.zip"',
            })
            .end(bytes)
        }
        if (!op) return send(r)
        return send({}, 404)
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        req.headers['x-darwin'] !== 'run'
      )
        return send({ error: 'Use the local workspace.' }, 403)
      req.setEncoding('utf8')
      let content = ''
      for await (const chunk of req) {
        content += chunk
        if (content.length > 64000) return send({ error: 'Request too large.' }, 413)
      }
      try {
        const body = JSON.parse(content || '{}')
        if (op === 'stop' && r && active?.r === r) {
          active.controller.abort()
          return send({ stopping: true })
        }
        if (op === 'preview' && r?.status === 'done') return send(await preview.update(r, body))
        if (active || legacyBusy()) return send({ error: 'Another experiment is running.' }, 409)
        if (!hasKey() && !['retest', 'verify'].includes(body.action))
          return send({ error: 'Configure FIREWORKS_API_KEY in .env.local and restart.' }, 403)
        if (id) return send({ error: 'Unknown action.' }, 400)
        const action = body.action || 'new'
        const source =
          action === 'verify' && body.test
            ? readTask(body.test)
            : records.find((row) => row.id === body.source)
        if (
          !['new', 'retest', 'verify', 'evolve'].includes(action) ||
          (action !== 'new' && !source)
        )
          throw Error('This local report is unavailable. Start a fresh run.')
        if (['retest', 'verify'].includes(action) && !source.route?.evidence)
          throw Error('This experiment has no verified route.')
        const row = create({
          url: body.url,
          goal: body.goal,
          source: action === 'new' ? null : source,
          action,
        })
        const controller = new AbortController()
        active = { r: row, controller }
        records.unshift(row)
        void runLive(row, controller, source)
          .catch(() => {
            row.status = 'blocked'
            row.issue = 'Local storage unavailable.'
          })
          .finally(() => {
            active = null
          })
        return send(row, 202)
      } catch (e) {
        return send({ error: e.message.split('\n')[0].slice(0, 210) }, 400)
      }
    },
  }
}
