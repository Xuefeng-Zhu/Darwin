import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { chooseWinner, summarize } from './score.mjs'
export function select(results, goal, project) {
  if (goal === 'balanced') return chooseWinner(results, project)
  const valid = Object.entries(results).filter(([, r]) => summarize(r, project).eligible)
  if (!valid.length) return null
  const cost = (r) => r.find((c) => c.id === goal).actions
  const best = Math.min(...valid.map(([, r]) => cost(r)))
  return chooseWinner(Object.fromEntries(valid.filter(([, r]) => cost(r) === best)), project)
}
export function newRun(mode, goal, project) {
  return {
    id: randomUUID(),
    project,
    mode,
    goal,
    started: new Date().toISOString(),
    phase: 0,
    status: 'running',
    rows: {},
    events: [],
  }
}
export async function run(exp, origin) {
  const { project } = exp
  const { base, presets, propose, evolve, scenarios, exercise, paths } = project
  const folder = '.data/runs/' + exp.id
  mkdirSync(folder, { recursive: true })
  function record(message) {
    exp.events.push({ ms: Date.now() - Date.parse(exp.started), message })
  }
  let browser
  try {
    record('Starting isolated browser contexts')
    const installed =
      existsSync('/Applications/Google Chrome.app') || existsSync('/usr/bin/google-chrome')
    browser = await chromium.launch({ channel: installed ? 'chrome' : undefined, headless: true })
    async function test(id) {
      const row = exp.rows[id]
      row.checks = []
      for (const key of Object.keys(scenarios)) {
        row.testing = key
        const result = await exercise(
          browser,
          origin,
          id === 'baseline' ? null : row.design,
          key,
          folder + '/' + id + '-' + key + '.jpg',
          paths.includes(key) ? folder + '/' + id + '-' + key : null,
          (progress) => {
            row.progress = progress
          },
        )
        if (result.retried)
          record(id + ' · ' + scenarios[key] + ' · Fresh browser retry after timeout')
        if (id !== 'baseline' && project.guard) project.guard(result, exp.rows.baseline.costs)
        row.checks.push(result)
        if (!result.pass && !row.rejected) {
          row.rejected = { check: key, issue: result.issue }
          record(id + ' eliminated · ' + scenarios[key] + ' · ' + (result.issue || 'Failed check'))
        }
      }
      delete row.testing
      delete row.progress
      if (project.snippet && id !== 'baseline') row.snippet = project.snippet(row.design)
      row.stats = summarize(row.checks, project)
      row.costs = Object.fromEntries(
        row.checks.filter((c) => paths.includes(c.id)).map((c) => [c.id, c.actions]),
      )
      record(
        id +
          ' · ' +
          row.stats.passed +
          '/' +
          row.stats.total +
          ' checks · ' +
          row.stats.actions +
          ' actions',
      )
    }
    const live = exp.mode === 'nexus'
    const ids = Object.keys(presets)
    if (exp.phase === 0) {
      exp.rows.baseline = {
        design: base,
        reason:
          project.baselineReason ||
          (project.sourceUrl
            ? 'Read-only copy of ' + project.sourceUrl
            : 'Current Mono checkout, loaded from checkout.json.'),
      }
      await test('baseline')
      if (!exp.rows.baseline.stats.eligible)
        throw Error(
          'Baseline did not pass the full suite. Inspect its evidence before running candidates.',
        )
      project.prepare?.(exp.rows.baseline.costs)
      exp.phase = 1
      record(
        live
          ? 'Requesting three designs from Nexus Auto'
          : 'Loading three reproducible local designs',
      )
      const all = await Promise.allSettled(
        ids.map(async (id) => {
          exp.rows[id] = live
            ? await propose(id, exp.goal)
            : {
                design: presets[id],
                reason:
                  project.id === 'mono' && id === 'A'
                    ? 'Stress test with the promo field removed.'
                    : 'Local reference design.',
              }
          record(
            id +
              ' · ' +
              (exp.rows[id].model || 'local') +
              (exp.rows[id].fallback ? ' · local fallback' : ''),
          )
        }),
      )
      for (const res of all) if (res.status === 'rejected') throw res.reason
    } else {
      if (
        exp.phase !== 1 ||
        !exp.rows.baseline?.stats.eligible ||
        !ids.every((id) => exp.rows[id]?.design && !exp.rows[id].checks)
      )
        throw Error('Expected a verified baseline and untested proposals')
      record('Resuming with a verified baseline and saved proposals')
    }
    exp.phase = 2
    const checked = await Promise.allSettled(ids.map(test))
    for (const res of checked) if (res.status === 'rejected') throw res.reason
    const parents = Object.fromEntries(
      ids.filter((id) => exp.rows[id].stats.eligible).map((id) => [id, exp.rows[id]]),
    )
    exp.parents = Object.keys(parents)
    if (!exp.parents.length) {
      exp.winner = 'baseline'
      exp.phase = 4
      exp.status = 'done'
      record('No eligible parents. Retained the verified baseline.')
      return
    }
    exp.phase = 3
    record('Recombining eligible designs · ' + exp.parents.join(' + '))
    const facts = Object.fromEntries(
      Object.entries(parents).map(([id, { design, stats, costs, checks }]) => [
        id,
        { design, stats, costs, failed: checks.filter((c) => !c.pass).map((c) => c.id) },
      ]),
    )
    exp.rows.evolved = live
      ? await propose('evolved', exp.goal, facts)
      : {
          design: evolve(parents),
          reason:
            project.localReason ||
            (project.sourceUrl
              ? 'Combine direct access with the full menu link set.'
              : 'Combine the fastest guest form with saved details and an open promo field.'),
        }
    if (exp.rows.evolved.fallback) record('Invalid model output · used local recombination')
    if (project.inheritance) {
      const traits = project.inheritance(parents, exp.rows.evolved.design)
      if (Object.values(traits).some((ids) => !ids.length)) throw Error('Unverified parent trait')
      exp.inheritance = traits
    }
    exp.phase = 4
    record(
      exp.rows.evolved.repeatOf
        ? 'Rechecking unchanged ' + exp.rows.evolved.repeatOf + ' in fresh browser sessions'
        : 'Verifying new design in fresh browser sessions',
    )
    await test('evolved')
    exp.winner = select(
      Object.fromEntries(Object.entries(exp.rows).map(([id, r]) => [id, r.checks])),
      exp.goal,
      project,
    )
    exp.replay = !!exp.winner && exp.winner !== 'baseline'
    exp.status = 'done'
    record('Verified winner · ' + exp.winner)
  } catch (e) {
    exp.error = e.message.split('\n')[0].slice(0, 200)
    exp.status = 'error'
    record(exp.error)
  } finally {
    await browser?.close().catch(() => {})
    exp.finished = new Date().toISOString()
    writeFileSync(folder + '/report.tmp', JSON.stringify(exp, null, 2))
    renameSync(folder + '/report.tmp', folder + '/report.json')
  }
}
