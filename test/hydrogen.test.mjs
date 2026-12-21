import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { hydrogen, parseDesign, validate } from '../engine/projects/hydrogen/index.mjs'
import { placeTestOrder, orderFor, catalog } from '../engine/projects/hydrogen/ledger.mjs'
import { summarize, chooseWinner } from '../engine/score.mjs'
const report = JSON.parse(readFileSync('hydrogen-example/report.json'))
test('Hydrogen validates prices, address and repeat submissions on the server', () => {
  const variant = catalog.variants.find((v) => v.size === '158cm')
  const body = {
    orderId: randomUUID(),
    qty: 2,
    cents: 120000,
    merchandiseId: variant.id,
    address: { name: 'Test', street: '123 Test', zip: '94103' },
  }
  assert.throws(() => placeTestOrder({ ...body, cents: 100000 }))
  assert.throws(() => placeTestOrder({ ...body, address: { ...body.address, zip: '12' } }))
  assert(!orderFor(body.orderId))
  const placed = placeTestOrder(body)
  assert.equal(placed.size, '158cm')
  assert.equal(placeTestOrder(body), placed)
  assert.throws(() => placeTestOrder({ ...body, qty: 1, cents: 60000 }))
  assert(!placed.address)
})
test('Hydrogen keeps only valid configuration fields and handles malformed output locally', () => {
  const valid = { ...hydrogen.presets.A, reason: 'Test { size }', cost: 1 }
  const answer = parseDesign('A', JSON.stringify(valid) + '{}')
  assert.deepEqual(answer.design, hydrogen.presets.A)
  assert.equal(answer.reason, valid.reason)
  assert.equal(answer.fallback, undefined)
  assert.equal(parseDesign('A', 'nonsense').fallback, true)
  const { B, C } = report.rows
  const parents = { B, C }
  const invalid = JSON.stringify(hydrogen.presets.A)
  assert.throws(() => validate('evolved', hydrogen.presets.A, parents))
  const safe = parseDesign('evolved', invalid, parents)
  assert.equal(safe.fallback, true)
  assert.deepEqual(validate('evolved', safe.design, parents), safe.design)
})
test('Hydrogen report reproduces every score and only inherits passing settings', () => {
  const results = {},
    parents = {}
  for (const [id, row] of Object.entries(report.rows)) {
    results[id] = row.checks
    assert.deepEqual(summarize(row.checks, hydrogen), row.stats)
    if (id.length === 1 && row.stats.eligible) parents[id] = row
    for (const check of row.checks) {
      assert.equal(check.actions, check.trail.length)
      const stem = 'hydrogen-example/' + id + '-' + check.id
      assert(existsSync(stem + '.jpg'))
      if (hydrogen.paths.includes(check.id))
        for (let i = 0; i <= check.actions; i++) assert(existsSync(stem + '-' + i + '.jpg'))
    }
  }
  assert.deepEqual(Object.keys(parents), report.parents)
  assert.deepEqual(report.inheritance, hydrogen.inheritance(parents, report.rows.evolved.design))
  assert.deepEqual(
    validate('evolved', report.rows.evolved.design, parents),
    report.rows.evolved.design,
  )
  assert.equal(chooseWinner(results, hydrogen), report.winner)
  assert.equal(report.rows.A.checks[0].size, '154cm')
  assert.equal(report.rows[report.winner].checks[0].cents, 60000)
})
