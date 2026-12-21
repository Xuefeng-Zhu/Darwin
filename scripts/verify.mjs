// Re-run the five recorded designs on the current store, without using any model or key.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { exercise, scenarios } from '../engine/projects/mono/check.mjs'
import { mono } from '../engine/projects/mono/index.mjs'
const summarize = (c) => score(c, mono)
import { chooseWinner, summarize as score } from '../engine/score.mjs'

const sample = JSON.parse(readFileSync('showcase/report.json'))
const types = {
  'index.html': 'text/html',
  'shop.js': 'text/javascript',
  'shop.css': 'text/css',
  'headphones.webp': 'image/webp',
  'checkout.json': 'application/json',
}
let misprice = false
const server = createServer((req, res) => {
  const key = new URL(req.url, 'http://localhost').pathname.replace(/^\/mono\//, '')
  if (!Object.hasOwn(types, key)) return res.writeHead(404).end()
  let body = readFileSync('public/mono/' + key)
  if (misprice && key === 'shop.js') body = body.toString().replace('13410', '14900')
  res.writeHead(200, { 'Content-Type': types[key] })
  res.end(body)
})
let browser
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + server.address().port
  const installed =
    existsSync('/Applications/Google Chrome.app') || existsSync('/usr/bin/google-chrome')
  browser = await chromium.launch({ channel: installed ? 'chrome' : undefined, headless: true })
  const outcomes = {}
  for (const [id, row] of Object.entries(sample.rows)) {
    const checks = []
    for (const key of Object.keys(scenarios)) {
      const check = await exercise(browser, origin, row.design, key)
      const expected = row.checks.find((c) => c.id === key)
      for (const metric of ['pass', 'actions', 'trail', 'orders', 'cents'])
        assert.deepEqual(check[metric], expected[metric], id + ' / ' + key + ' / ' + metric)
      if (!check.pass) assert.equal(check.issue.split('\n')[0], expected.issue.split('\n')[0])
      checks.push(check)
    }
    assert.deepEqual(summarize(checks), row.stats)
    outcomes[id] = checks
    console.log(
      id,
      row.stats.passed + '/8',
      row.stats.actions,
      'actions',
      row.stats.eligible ? 'eligible' : 'eliminated',
    )
  }
  assert.equal(chooseWinner(outcomes, mono), sample.winner)
  assert.deepEqual(
    outcomes.A.filter((c) => !c.pass).map((c) => c.id),
    ['coupon', 'badCoupon'],
  )
  assert.equal(outcomes.A.find((c) => c.id === 'coupon').cents, 14900)
  assert.equal(outcomes[sample.winner].find((c) => c.id === 'coupon').cents, 13410)
  console.log('Verified order amounts, all 40 checks and winner', sample.winner)
  // Falsification control. Only the served in-memory JS changes, never the project files.
  misprice = true
  const broken = await exercise(browser, origin, sample.rows.evolved.design, 'coupon')
  assert.equal(broken.pass, false)
  assert.equal(broken.cents, 14900)
  assert.equal(broken.orders, 1)
  const rejected = summarize(
    sample.rows.evolved.checks.map((c) => (c.id === 'coupon' ? broken : c)),
  )
  assert.equal(rejected.eligible, false)
  console.log('Negative control: full-price charge with discounted receipt rejected.')
} finally {
  await browser?.close()
  server.close()
}
