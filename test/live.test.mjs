import test from 'node:test'
import assert from 'node:assert/strict'
import { grade } from '../engine/live/score.mjs'
import { choose } from '../engine/live/runner.mjs'
import { checkUrl, permitted } from '../engine/live/policy.mjs'
import { brain, verifyEvidence, contract } from '../engine/live/brain.mjs'
import { resolveControl } from '../engine/live/browser.mjs'
import { validateSet, fingerprint, validate } from '../engine/live/variants.mjs'
import { readTask } from '../engine/live/import.mjs'
import { zip } from '../engine/live/export.mjs'
const rows = () =>
  ['desktop', 'mobile'].flatMap((device) =>
    [1, 2, 3].map((round) => ({
      round,
      device,
      pass: true,
      invalid: false,
      broken: false,
      actions: 4,
      ms: 1000,
      find: 10,
      visual: 7,
    })),
  )
test('baseline weights and viewport medians', () => {
  const a = rows()
  a[0].ms = 9000
  const g = grade(a)
  assert.equal(g.eligible, true)
  assert.equal(g.score, 74.5)
  assert.equal(g.devices.desktop.ms, 1000)
  assert.equal(g.parts.steps, 10)
})
test('faster version cannot lose a mobile success or break controls', () => {
  const a = rows().map((r) => ({ ...r, actions: 1, ms: 20, find: 15, visual: 10 }))
  a[4].pass = false
  const g = grade(a, rows())
  assert.ok(g.score > grade(rows()).score)
  assert.equal(g.eligible, false)
  assert.match(g.reason, /mobile success/)
  a[4].pass = true
  a[1].broken = true
  assert.equal(grade(a, rows()).eligible, false)
})
test('missing, invalid, repeated and interrupted trials cannot count', () => {
  for (const problem of [
    { invalid: true },
    { ms: NaN },
    { actions: -1 },
    { pass: 'yes' },
    { complete: false },
    { round: 2 },
  ]) {
    const a = rows()
    Object.assign(a[0], problem)
    assert.equal(grade(a, rows()).eligible, false)
  }
  assert.equal(grade(rows(), rows().slice(1)).score, null)
  assert.equal(grade([...rows(), { ...rows()[2], invalid: true }]).eligible, true)
  assert.equal(
    grade(
      rows(),
      rows().map((x) => ({ ...x, pass: false })),
    ).score,
    null,
  )
})
test('ties, repeats and disqualified scores do not replace original', () => {
  const base = { id: 'Original', grade: grade(rows()) }
  const a = { id: 'A', grade: { ...base.grade } }
  const e = { id: 'E', repeatOf: 'A', grade: { eligible: true, score: 99 } }
  const record = { variants: [base, a, e, { id: 'B', grade: { eligible: false, score: 100 } }] }
  assert.equal(choose(record).winner, 'Original')
  a.grade.score++
  assert.equal(choose(record).winner, 'A')
  base.grade.eligible = false
  assert.equal(choose(record).winner, null)
})
test('public browsing boundaries and origin', () => {
  const origin = 'https://example.org'
  for (const path of [
    '/checkout',
    '/log-in',
    '/cart/add',
    '/account',
    '/register',
    '/?token=abc',
    '/?action=buy',
    '/reset',
    '/foo#access_token=test',
    '/delete?item=4',
  ])
    assert.throws(() => checkUrl(origin + path))
  for (const address of [
    'file:///tmp/hello',
    'http://localhost/',
    'http://192.168.1.2',
    'https://user:pass@example.org',
    'https://other.org',
    'http://127.0.0.1:4387',
  ])
    assert.throws(() => checkUrl(address, origin))
  assert.equal(checkUrl(origin + '/search?q=blue', origin).pathname, '/search')
  assert.equal(permitted('加入购物车'), false)
})
test('all quotes must belong to the visible page', () => {
  const page = { heading: 'Blue shirt', text: 'Size L, £25, In stock' }
  const checks = ['Blue shirt', '£25', 'In stock']
  assert.ok(verifyEvidence(page, checks))
  assert.equal(verifyEvidence({ ...page, heading: 'Red shirt' }, checks), false)
  assert.equal(verifyEvidence({ heading: 'Search results', text: 'blue shirt' }, checks), false)
  assert.equal(verifyEvidence(page, []), false)
  assert.equal(verifyEvidence(page, ['£2']), false)
  assert.equal(verifyEvidence({ ...page, text: '£25.80' }, ['£25']), false)
})
test('stale or ambiguous controls fail before clicking', () => {
  const step = { kind: 'filter', name: 'Size', key: 'abc', url: 'https://example.org/' }
  for (const list of [
    [],
    [step, step],
    [{ ...step, name: 'Price' }],
    [{ ...step, url: 'https://example.org/sale' }],
  ])
    assert.throws(() => resolveControl({ controls: list }, step))
})
test('only allowed, distinct edits and inherited traits', () => {
  const path = [{ name: 'Guide', kind: 'link', group: true, renameable: true }]
  const design = (...types) => ({
    reason: 'Find a link',
    ops: types.map((type) => ({ type, at: 0 })),
  })
  const parents = validateSet(
    ['raise', 'enlarge', 'spacing'].map((t) => design(t)),
    path,
  ).map((p, i) => ({ ...p, id: String(i) }))
  const [child] = validateSet([design('raise', 'spacing')], path, parents)
  assert.deepEqual(
    child.ops.flatMap((o) => o.from),
    ['0', '2'],
  )
  assert.equal(fingerprint(child), fingerprint(design('spacing', 'raise')))
  assert.throws(() => validate(design('emphasize', 'raise'), path, parents))
  for (const bad of ['newLink', 'eval', 'expand', 'clarify', 'inject'])
    assert.throws(() => validate(design(bad), path))
  assert.throws(() => validateSet([design('raise'), design('raise'), design('spacing')], path))
  assert.throws(() =>
    validate(
      { reason: 'shortcut', ops: [{ at: 0, type: 'clarify', label: '£25 in stock' }] },
      path,
    ),
  )
})
test('stop and per-run limits block model calls', async () => {
  const ctl = new AbortController()
  let calls = 0
  const env = { record: { calls: [], limits: { calls: 1 } }, save() {}, signal: ctl.signal }
  const ask = brain(env, async () => {
    calls++
    return { content: '{"ok":true}', tokens: 2 }
  })
  assert.deepEqual(await ask('test', '', {}), { ok: true })
  await assert.rejects(ask('test', '', {}), /budget/)
  ctl.abort()
  await assert.rejects(ask('test', '', {}), /abort/i)
  assert.equal(calls, 1)
})
test('ambiguous tasks request clarification before navigation', async () => {
  await assert.rejects(
    contract({ record: { goal: 'find it' }, model: async () => ({ blocked: 'Which item?' }) }),
    /Which item/,
  )
})
test('portable checks re-resolve controls and never trust proposed edits', () => {
  const url = 'https://example.org/'
  const task = {
    schema: 'darwin.test.1',
    url,
    goal: 'Open guide',
    conditions: ['Guide'],
    steps: [{ key: '0123456789abcdef-0', name: 'Guide', kind: 'link', page: url }],
    expected: { url: url + 'guide', quotes: ['Guide'] },
    variants: [{ ops: ['inject'] }],
  }
  const r = readTask(task)
  assert.deepEqual(r.variants, [])
  assert.throws(() =>
    readTask({ ...task, expected: { ...task.expected, url: 'https://another.org/' } }),
  )
  assert.throws(() => readTask({ ...task, steps: [{ ...task.steps[0], name: 'Buy' }] }))
})
test('ZIP has central directory with all entries', () => {
  const out = zip([
    ['a.txt', 'Hi'],
    ['b.json', '{}'],
  ])
  assert.equal(out.readUInt32LE(0), 0x04034b50)
  assert.equal(out.readUInt32LE(out.length - 22), 0x06054b50)
  assert.equal(out.readUInt16LE(out.length - 12), 2)
})
