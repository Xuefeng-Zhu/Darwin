import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mono } from '../engine/projects/mono/index.mjs'
import { chooseWinner as choose, summarize as score } from '../engine/score.mjs'
import { scenarios } from '../engine/projects/mono/check.mjs'
import { base, validate } from '../engine/projects/mono/variants.mjs'
const chooseWinner = (r) => choose(r, mono),
  summarize = (c) => score(c, mono)
const checks = (n) => Object.keys(scenarios).map((id) => ({ id, pass: true, actions: n }))
test('gate rejects missing, duplicate and failed checks', () => {
  const ok = checks(2)
  for (const bad of [
    [],
    ok.slice(1),
    ok.concat(ok[1]),
    ok.map((c) => (c.id === 'mobile' ? { ...c, pass: false } : c)),
    checks(0),
  ])
    assert.equal(summarize(bad).eligible, false)
  assert.equal(chooseWinner({ A: ok, B: checks(1).slice(2) }), 'A')
  assert.equal(chooseWinner({ B: [] }), null)
})
test('three purchase paths, baseline wins ties', () => {
  assert.equal(summarize(checks(7)).actions, 21)
  assert.equal(chooseWinner({ A: checks(6), evolved: checks(4), baseline: checks(4) }), 'baseline')
})
test('designs cannot inject markup or change prices', () => {
  assert.deepEqual(validate({ ...base, cents: 1 }), base)
  assert.throws(() => validate({ ...base, tone: '<script>' }))
})
const select = (r, g) => rank(r, g, mono)
import { select as rank } from '../engine/lab.mjs'
import { readFileSync, existsSync } from 'node:fs'
test('goal is respected, even for a slower total path', () => {
  const a = checks(4),
    b = checks(5)
  b[0].actions = 3
  assert.equal(select({ A: a, B: b }, 'guest'), 'B')
  assert.equal(select({ A: a, B: b }, 'balanced'), 'A')
})
test('recorded run has complete evidence and compatible score totals', () => {
  const example = JSON.parse(readFileSync('example/report.json'))
  const groups = {}
  for (const [id, row] of Object.entries(example.rows)) {
    assert.deepEqual(validate(row.design), row.design)
    groups[id] = row.checks
    assert.deepEqual(summarize(row.checks), row.stats)
    for (const c of row.checks) {
      assert(existsSync('example/' + id + '-' + c.id + '.jpg'))
      assert.equal(c.actions, c.trail.length)
      if (
        ['baseline', example.winner].includes(id) &&
        ['guest', 'coupon', 'returning'].includes(c.id)
      ) {
        for (let i = 0; i <= c.actions; i++)
          assert(existsSync('example/' + id + '-' + c.id + '-' + i + '.jpg'))
      }
    }
  }
  assert.equal(select(groups, example.goal), example.winner)
})

test('faster checkout with missing promo support cannot contribute or win', () => {
  const outcomes = Object.fromEntries(['A', 'B', 'C'].map((id, i) => [id, checks(i + 1)]))
  outcomes.A.find((c) => c.id === 'coupon').pass = false
  const parents = Object.fromEntries(
    Object.entries(outcomes).map(([id, list]) => [
      id,
      {
        design: mono.presets[id],
        stats: summarize(list),
        costs: Object.fromEntries(
          mono.paths.map((key) => [key, list.find((c) => c.id === key).actions]),
        ),
      },
    ]),
  )
  const child = mono.evolve(parents)
  assert.equal(child.promo, 'visible')
  assert.equal(child.name, 'full')
  const inherited = mono.inheritance(parents, child)
  assert.ok(Object.values(inherited).every((sources) => sources.length && !sources.includes('A')))
  assert.deepEqual(inherited.promo, ['B'])
  assert.equal(chooseWinner(outcomes), 'B')
  assert.throws(() => mono.evolve({ A: parents.A }))
  // Re-run the comparison with different failures to prove the gate isn't tied to a letter.
  outcomes.A.find((c) => c.id === 'coupon').pass = true
  outcomes.B.find((c) => c.id === 'mobile').pass = false
  assert.equal(chooseWinner(outcomes), 'A')
})

test('the checkout showcase is reproducible from eligible parents and recorded frames', () => {
  const exp = JSON.parse(readFileSync('showcase/report.json'))
  const results = {}
  const parents = {}
  for (const [id, row] of Object.entries(exp.rows)) {
    results[id] = row.checks
    assert.deepEqual(validate(row.design), row.design)
    assert.deepEqual(summarize(row.checks), row.stats)
    if (['A', 'B', 'C'].includes(id) && row.stats.eligible) parents[id] = row
    for (const c of row.checks) {
      const stem = 'showcase/' + id + '-' + c.id
      assert(existsSync(stem + '.jpg'))
      if (mono.paths.includes(c.id)) {
        assert.equal(c.actions, c.trail.length)
        for (let n = 0; n <= c.actions; n++) assert(existsSync(stem + '-' + n + '.jpg'))
      }
    }
  }
  assert.deepEqual(Object.keys(parents).sort(), exp.parents)
  assert.deepEqual(
    mono.inheritance(
      Object.fromEntries(exp.parents.map((id) => [id, parents[id]])),
      exp.rows.evolved.design,
    ),
    exp.inheritance,
  )
  assert.deepEqual(Object.values(exp.inheritance).flat().includes('A'), false)
  assert.equal(select(results, exp.goal), exp.winner)
  assert.equal(exp.winner, 'evolved')
})
