import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shortlist, freezePlan } from '../engine/projects/web/plan.mjs'
import { validateBatch } from '../engine/projects/web/designs.mjs'
import { discover, adaptiveProject } from '../engine/projects/web/adaptive.mjs'
import { summarize } from '../engine/score.mjs'

const site = {
  id: 'demo',
  url: 'https://example.org/',
  links: ['Documentation', 'Privacy', 'FAQ', 'Jobs'].map((name, i) => ({
    id: 'L' + i,
    url: 'https://example.org/' + i + '?omit=yes',
    name,
    y: 70 + i * 1200,
  })),
}
const tasks = site.links.map((l) => ({
  id: l.id,
  intent: 'Visit ' + l.name,
  url: 'https://ignored.invalid',
  name: 'spoof',
}))
const fake = async () => ({
  content: JSON.stringify({ tasks }),
  model: 'fixture',
  tokens: 12,
  ms: 4,
})
const designs = ['bar', 'menu', 'dock'].map((layout, i) => ({
  layout,
  tone: 'ink',
  links: ['L' + i],
  reason: 'Test ' + layout,
}))
const content = JSON.stringify({ designs })
const ids = tasks.map((t) => t.id)

test('same-host shortlist includes relevant deep and shallow labels including Chinese', () => {
  const pool = Array.from({ length: 140 }, (_, i) => ({
    ...site.links[0],
    id: 'L' + i,
    y: i * 100,
    name: i === 60 ? '贡献指南' : 'Guide',
  }))
  assert.equal(shortlist(pool, '我要贡献代码')[0].id, 'L60')
  assert.equal(shortlist(pool, 'unrelated').length, 100)
  assert.deepEqual(
    shortlist(pool, 'unrelated', 2).map((t) => t.id),
    ['L139', 'L0'],
  )
})
test('server supplies immutable URLs and names, discards model-provided destinations', async () => {
  const plan = await discover(site, 'Read policies', async (prompt) => {
    assert.doesNotMatch(prompt, /omit=yes|example\.org/)
    return fake()
  })
  assert.equal(plan.tasks.length, 4)
  assert.equal(plan.tasks[0].name, site.links[0].name)
  assert.equal(plan.tasks[0].url, site.links[0].url)
  assert.throws(() => (plan.tasks[0].url = 'fake'))
  assert.throws(() => plan.tasks.pop())
})
test('bad or unsupported plans never become experiments', async () => {
  for (const entries of [
    [],
    [...tasks, tasks[0]],
    [tasks[1], tasks[1]],
    [{ id: 'L10', intent: 'unknown' }],
    [{ id: ['L1'], intent: 'array' }],
    [{ id: 'L1', intent: ' ' }],
    [{ id: 'L1', intent: 'x'.repeat(141) }],
  ])
    assert.throws(() => freezePlan(site.links, 'goal', JSON.stringify({ tasks: entries })))
  await assert.rejects(
    discover(site, 'pay now', async () => ({ content: '{"tasks":[]}' })),
    /No direct match/,
  )
  await assert.rejects(
    discover(site, 'test', async () => ({ content: 'invalid' })),
    /invalid test plan/,
  )
  await assert.rejects(discover(site, ' ', fake))
})
test('accept only approved snapshot tasks, prevent one slower task from hiding behind faster total', async () => {
  const plan = await discover(site, 'Onboarding', fake)
  const restored = JSON.parse(JSON.stringify(plan))
  for (const chosen of [[], ['L0', 'L0'], ['L8']])
    assert.throws(() => adaptiveProject(site, restored, chosen))
  assert.throws(() => adaptiveProject({ ...site, id: 'another' }, restored, ids))
  const project = adaptiveProject(site, restored, ['L2', 'L0'])
  assert.deepEqual(project.paths, ['L0', 'L2'])
  const checks = Object.keys(project.scenarios).map((id) => ({
    id,
    pass: true,
    actions: id === 'L0' ? 2 : 1,
  }))
  for (const check of checks) project.guard(check, { L0: 1, L2: 9 })
  assert.equal(summarize(checks, project).eligible, false)
  assert.match(checks[0].issue, /regressed/)
  assert.equal(checks[1].pass, true)
})
test('one batch uses baseline metrics, repeated parent labeled as retest', async () => {
  const plan = await discover(site, 'Support', fake)
  const project = adaptiveProject(site, plan, ids, async (prompt) => {
    assert.match(prompt, /"baselineActions":7/)
    assert.doesNotMatch(prompt, /omit=yes/)
    return {
      model: 'fixture',
      content: prompt.includes('Return ONE') ? JSON.stringify({ designs: [designs[0]] }) : content,
    }
  })
  project.prepare({ L0: 7, L1: 4, L2: 2, L3: 1 })
  const [A, B] = await Promise.all(['A', 'B', 'C'].map((id) => project.propose(id)))
  assert.equal(project.calls.length, 1)
  assert.equal((await project.propose('evolved', 'balanced', { A, B })).repeatOf, 'A')
  assert.equal(project.calls.length, 2)
})
test('disallows duplicate designs, unknown layouts, or unverified traits in a child', () => {
  const parents = { A: { design: designs[0] }, B: { design: designs[1] } }
  for (const change of [
    { links: ['L2'] },
    { links: ['L1', 'L1'] },
    { layout: 'dock' },
    { tone: 'teal' },
    { layout: 'script' },
  ]) {
    assert.throws(() =>
      validateBatch(JSON.stringify({ designs: [{ ...designs[0], ...change }] }), ids, parents),
    )
  }
  assert.throws(() =>
    validateBatch(JSON.stringify({ designs: [designs[0], designs[0], designs[2]] }), ids),
  )
  assert.equal(
    validateBatch(
      JSON.stringify({ designs: [{ ...designs[0], links: ['L0', 'L1'] }] }),
      ids,
      parents,
    ).length,
    1,
  )
})
test('invalid model batches stop after two attempts and never use fixed presets', async () => {
  const plan = await discover(site, 'Support', fake)
  const project = adaptiveProject(site, plan, ids, async () => ({ content: 'oops' }))
  project.prepare({ L0: 1 })
  await assert.rejects(project.propose('A'), /Two invalid/)
  assert.deepEqual(
    project.calls.map((c) => c.accepted),
    [false, false],
  )
})
