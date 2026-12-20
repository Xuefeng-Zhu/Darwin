import { test } from 'node:test'
import assert from 'node:assert/strict'
import { webProject, navigation } from '../engine/projects/web/index.mjs'
import { summarize, chooseWinner } from '../engine/score.mjs'
import { publicUrl } from '../engine/projects/web/fetch.mjs'
const site = {
  id: 'test',
  url: 'https://example.com/',
  links: [
    { id: 'L1', name: 'Books & more', url: 'https://example.com/a?x=1&y=2', y: 900 },
    { id: 'L2', name: 'News', url: 'https://example.com/news', y: 70 },
  ],
}
test('only unique selected links count toward the action total', () => {
  const project = webProject(site, ['L1'])
  const checks = Object.keys(project.scenarios).map((id) => ({ id, pass: true, actions: 1 }))
  assert.deepEqual(summarize(checks, project), { passed: 3, total: 3, eligible: true, actions: 1 })
  assert.equal(chooseWinner({ baseline: checks, evolved: checks }, project), 'baseline')
  assert.equal(
    summarize(
      checks.filter((c) => c.id !== 'mobile'),
      project,
    ).eligible,
    false,
  )
  for (const invalid of [[], ['L1', 'L1'], ['L9']]) assert.throws(() => webProject(site, invalid))
})
test('published fragment restores absolute links and escapes label text', () => {
  const p = webProject(site, ['L1', 'L2'])
  const local = navigation(site, p.presets.A)
  assert.match(local, /href="\/destination\/test\/L1"/)
  assert.doesNotMatch(local, /example.com/)
  const html = p.snippet(p.presets.A)
  assert.match(html, /Books &amp; more/)
  assert.ok(html.includes('https://example.com/a?x=1&amp;y=2'))
  assert.doesNotMatch(html, /data-shortcut|\/destination\//)
})
test('capture accepts standard public web URLs only', () => {
  assert.equal(publicUrl(site.url).origin, 'https://example.com')
  for (const url of [
    'http://localhost/',
    'http://127.0.0.1',
    'https://example.com:1234',
    'file:///tmp',
  ])
    assert.throws(() => publicUrl(url))
})
