// Local evidence audit. Never contacts a site or model.
import { history, choose, root, uuid } from '../engine/live/runner.mjs'
import { grade } from '../engine/live/score.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fingerprint } from '../engine/live/variants.mjs'
const wanted = process.argv.slice(2)
const reports = history().filter(
  (r) => (!wanted.length || wanted.includes(r.id)) && r.status === 'done' && r.variants.length,
)
if (!reports.length || (wanted.length && reports.length !== new Set(wanted).size))
  throw Error('No matching complete local measurements.')
for (const r of reports) {
  let count = 0,
    frames = 0
  const checkFrame = (f) => {
    assert.ok(uuid(f.file.slice(0, -4)) && f.file.endsWith('.jpg'))
    const bytes = readFileSync(root + r.id + '/' + f.file)
    assert.equal(bytes.readUInt16BE(0), 0xffd8)
    assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9)
    frames++
  }
  assert.equal(r.plan.criteria.length, r.route.evidence.quotes.length)
  for (const route of r.routes) route.frames.forEach(checkFrame)
  const base = r.variants[0]
  assert.equal(base.id, 'Original')
  for (const v of r.variants) {
    assert.deepEqual(grade(v.trials, base.trials), v.grade)
    for (const t of v.trials) {
      if (!t.invalid) count++
      t.frames.forEach(checkFrame)
      if (t.pass) {
        assert.equal(t.frames.at(-1).url, r.route.evidence.url)
        assert.equal(t.metrics.length, r.route.steps.length)
        assert.equal(t.changes.length, v.ops.length)
      }
    }
    if (v.id === 'E') {
      const parents = r.variants.filter((p) => r.parents.includes(p.id))
      assert.ok(parents.length >= 2 && parents.every((p) => p.grade.eligible))
      assert.equal(v.repeatOf, parents.find((p) => fingerprint(p) === fingerprint(v))?.id)
      for (const op of v.ops)
        assert.ok(
          parents.some(
            (p) =>
              op.from.includes(p.id) &&
              p.ops.some((o) => o.type === op.type && o.at === op.at && o.label === op.label),
          ),
        )
    }
  }
  if (r.action !== 'verify') assert.equal(choose(r).winner, r.winner)
  if (['verify', 'retest'].includes(r.action)) assert.equal(r.calls.length, 0)
  console.log(
    r.id,
    r.host,
    r.action,
    count,
    'trials',
    frames,
    'JPEGs',
    r.calls.length,
    'model calls',
    r.winner || 'no winner',
  )
}
