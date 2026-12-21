// Verify saved measurements. No live pages, accounts or API calls are required.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chooseWinner, summarize } from '../engine/score.mjs'
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
for (const [file, starting, final] of [
  ['../hydrogen-example/report.json', 28, 14],
  ['navigation/local.json', 14, 3],
  ['navigation/nexus.json', 12, 3],
]) {
  const { project, rows, winner, status, mode } = JSON.parse(read(file))
  assert.equal(status, 'done')
  assert.deepEqual(Object.keys(rows).sort(), ['A', 'B', 'C', 'baseline', 'evolved'])
  const checks = {}
  for (const [id, row] of Object.entries(rows)) {
    checks[id] = row.checks
    assert.deepEqual(summarize(row.checks, project), row.stats)
    for (const result of row.checks) {
      assert.equal(result.actions, result.trail.length)
      if (!project.paths.includes(result.id)) continue
      assert.equal(row.costs[result.id], result.actions)
      if (project.sourceUrl) {
        const source = rows.baseline.checks.find((v) => v.id === result.id)
        assert.equal(result.destination, source.destination)
        if (id === winner) assert(row.snippet.includes('href="' + source.destination + '"'))
      }
    }
  }
  assert.equal(chooseWinner(checks, project), winner)
  assert.equal(rows.baseline.stats.actions, starting)
  assert.equal(rows[winner].stats.actions, final)
  assert.equal(rows[winner].stats.eligible, true)
  if (project.sourceUrl && mode === 'offline')
    assert.equal(rows[winner].snippet.trim(), read('navigation/quick-links.html').trim())
  console.log(project.title, mode, starting, '→', final, 'winner', winner)
}
