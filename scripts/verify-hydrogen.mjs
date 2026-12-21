import { chromium } from 'playwright'
import { existsSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { hydrogen } from '../engine/projects/hydrogen/index.mjs'
import { chooseWinner, summarize } from '../engine/score.mjs'
const report = JSON.parse(readFileSync('hydrogen-example/report.json'))
process.env.PORT = process.env.VERIFY_PORT || '4396'
const { server } = await import('../server.mjs')
let browser
try {
  if (!server.listening) await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const installed =
    existsSync('/Applications/Google Chrome.app') || existsSync('/usr/bin/google-chrome')
  browser = await chromium.launch({ channel: installed ? 'chrome' : undefined })
  const results = {}
  for (const [id, row] of Object.entries(report.rows)) {
    results[id] = []
    for (const key of Object.keys(hydrogen.scenarios)) {
      const actual = await hydrogen.exercise(browser, origin, row.design, key)
      const expected = row.checks.find((c) => c.id === key)
      assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected, id + ' / ' + key)
      results[id].push(actual)
    }
    const stats = summarize(results[id], hydrogen)
    assert.deepEqual(stats, row.stats)
    console.log(id, stats.passed + '/8 checks,', stats.actions, 'actions')
  }
  assert.equal(chooseWinner(results, hydrogen), report.winner)
  console.log('Verified', report.winner, 'without inference.')
} finally {
  await browser?.close()
  server.close()
}
