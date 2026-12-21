import { build } from 'vite'
import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import { grade } from '../engine/live/score.mjs'
import assert from 'node:assert/strict'
await build({ mode: 'hosted' })
cpSync('hosted/public', 'dist', { recursive: true })
const records = []
for (const name of readdirSync('dist/experiments').filter((n) => n.endsWith('.zip'))) {
  const files = unzipSync(readFileSync('dist/experiments/' + name))
  const report = JSON.parse(strFromU8(files['report.json']))
  const { id, host, goal, created, winner, status, variants, route } = report
  assert.equal(status, 'done')
  assert.equal(name, id + '.zip')
  for (const v of variants) {
    assert.deepEqual(grade(v.trials, variants[0].trials), v.grade)
    for (const t of v.trials) for (const f of t.frames) assert(files['frames/' + f.file])
  }
  writeFileSync('dist/experiments/' + id + '.jpg', files['frames/' + route.frames[0].file])
  records.push({ id, host, goal, created, winner, status, cover: id + '.jpg' })
}
records.sort((a, b) => b.created.localeCompare(a.created))
writeFileSync('dist/experiments/list.json', JSON.stringify({ records }))
const { headers } = JSON.parse(readFileSync('vercel.json'))
writeFileSync('dist/vercel.json', JSON.stringify({ framework: null, headers }))
