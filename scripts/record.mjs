// Re-execute approved designs locally. Frames are never synthesized or sent to a model.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { exercise } from '../engine/projects/mono/check.mjs'
import assert from 'node:assert/strict'
const runId = process.argv[2]
assert.match(runId, /^[a-f0-9-]{36}$/)
const dir = '.data/runs/' + runId
const run = JSON.parse(readFileSync(dir + '/report.json'))
const browser = await chromium.launch({
  headless: true,
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
})
try {
  for (const id of ['baseline', run.winner]) {
    for (const key of ['guest', 'returning', 'coupon']) {
      const check = run.rows[id].checks.find((c) => c.id === key)
      const replay = await exercise(
        browser,
        'http://127.0.0.1:' + (process.env.PORT || 4387),
        run.rows[id].design,
        key,
        null,
        dir + '/' + id + '-' + key,
      )
      assert.deepEqual(replay.trail, check.trail)
      assert.equal(replay.pass, true)
      assert.equal(replay.cents, check.cents)
      assert.equal(replay.orders, check.orders)
      console.log(id, key, check.actions, 'actions verified')
    }
  }
  writeFileSync(
    dir + '/replay.json',
    JSON.stringify({ recorded: new Date().toISOString(), verified: true }),
  )
} finally {
  await browser.close()
}
