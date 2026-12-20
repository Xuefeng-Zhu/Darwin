// Re-run the five recorded designs on the current store, without using any model or key.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { exercise, scenarios } from '../engine/projects/mono/check.mjs'
import { mono } from '../engine/projects/mono/index.mjs'
const summarize = (c) => score(c, mono)
import { summarize as score } from '../engine/score.mjs'

const sample = JSON.parse(readFileSync('example/report.json'))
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
  for (const [id, row] of Object.entries(sample.rows)) {
    const checks = []
    for (const key of Object.keys(scenarios)) {
      const check = await exercise(browser, origin, row.design, key)
      assert.ok(check.pass, id + ' / ' + key + ' ' + check.issue)
      checks.push(check)
    }
    assert.deepEqual(summarize(checks), row.stats)
    console.log(id, '8/8', row.stats.actions, 'actions')
  }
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
