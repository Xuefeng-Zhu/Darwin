import { checkFilters } from './filters.mjs'
import { visitor } from './policy.mjs'
import { startPage, inspect, resolveControl, act, modify, shot } from './browser.mjs'
import { verifyEvidence } from './brain.mjs'

export async function prepare(s, step, variant, index) {
  const before = await inspect(s)
  if (before.url !== step.page) throw Error('The page changed before ' + step.name)
  const old = resolveControl(before, step)
  const ops = variant.ops.filter((o) => o.at === index)
  let c = old,
    info = before
  const changes = []
  for (const op of [...ops].sort(
    (a, b) => Number(a.type === 'clarify') - Number(b.type === 'clarify'),
  )) {
    const delta = await modify(s, info, { ...c, ...op })
    changes.push({ ...op, ...delta })
    info = await inspect(s)
    if (op.type === 'clarify') {
      const matches = info.controls.filter(
        (x) => x.name === op.label && x.url === old.url && x.kind === old.kind,
      )
      if (matches.length !== 1) throw Error('Relabeled control no longer matches its destination.')
      c = matches[0]
    } else c = resolveControl(info, step)
  }
  if (info.overflow > Math.max(2, before.overflow + 2) || c.width < 2 || c.height < 2)
    throw Error('New horizontal overflow or hidden control.')
  if (ops.length) {
    const current = new Map(info.controls.map((x) => [x.key, x]))
    for (const a of before.controls) {
      if (a.key === old.key) continue
      const now = current.get(a.key)
      if (
        !now ||
        now.url !== a.url ||
        now.kind !== a.kind ||
        now.options.join('|') !== a.options.join('|')
      )
        throw Error('Existing control changed: ' + a.name)
    }
    if (c.url !== old.url || c.options.join('|') !== old.options.join('|'))
      throw Error('Target behavior changed.')
  }
  return { info, c, changes, old }
}
const round = (n) => Math.round(n * 100) / 100
export async function trial(env, variant, device, roundNo) {
  const { record, signal } = env
  const route = record.route
  const t = {
    device,
    round: roundNo,
    pass: false,
    invalid: false,
    broken: false,
    actions: 0,
    ms: 0,
    frames: [],
    metrics: [],
    changes: [],
  }
  variant.trials.push(t)
  const s = await visitor(env, device)
  const begin = performance.now()
  let duration = 0,
    currentStep = 0
  const capture = async (label) => {
    const file = env.frameName()
    await shot(s, env.path(file))
    const frame = { file, label, url: s.page.url(), step: currentStep }
    t.frames.push(frame)
    record.live = { ...frame, version: variant.id, device, round: roundNo }
    env.save()
  }
  const watchdog = setTimeout(() => s.context.close().catch(() => {}), 105000)
  try {
    await startPage(s)
    for (const [index, step] of route.steps.entries()) {
      currentStep = index
      signal.throwIfAborted()
      const { info, c, changes } = await prepare(s, step, variant, index)
      t.changes.push(...changes)
      const metric = {
        name: c.name,
        y: c.y,
        visible: c.visible,
        overflow: Math.max(0, info.overflow),
        font: c.font,
        width: c.width,
        height: c.height,
        scrolls: 0,
      }
      t.metrics.push(metric)
      await capture(index ? 'Arrive · ' + info.heading : 'Open · ' + info.title)
      let clock = performance.now()
      const preOpened = changes.some((x) => x.type === 'expand') && step.kind === 'expand'
      if (!preOpened)
        await act(s, c, step.value, async (dir) => {
          duration += performance.now() - clock
          t.actions++
          metric.scrolls++
          if (t.actions > record.limits.actions) throw Error('Action budget exceeded.')
          await capture(dir === 1 ? 'Scroll down' : 'Scroll up')
          clock = performance.now()
        })
      duration += performance.now() - clock
      t.actions += preOpened ? 0 : step.kind === 'search' ? 2 : 1
      if (t.actions > record.limits.actions) throw Error('Action budget exceeded.')
      metric.action = step.kind + ' · ' + step.name + (step.value ? ' · ' + step.value : '')
    }
    currentStep = route.steps.length
    const final = await inspect(s)
    await capture('Check original content · ' + final.heading)
    if (final.url !== route.evidence.url || !verifyEvidence(final, route.evidence.quotes)) {
      t.invalid = final.url === route.evidence.url && t.changes.every((c) => c.type !== 'clarify')
      throw Error(
        t.invalid
          ? 'Original evidence changed. Comparison unavailable.'
          : 'Final page or required facts did not match.',
      )
    }
    if (!t.metrics.length) throw Error('No action to measure.')
    const avg = (f) => t.metrics.reduce((a, m) => a + f(m), 0) / t.metrics.length
    const first = avg((m) => (m.visible ? 5 : 0))
    const effort = Math.max(0, 5 - (t.metrics.length - 1))
    const scroll = avg((m) => Math.max(0, 5 - m.scrolls))
    const size = avg((m) => (m.font >= 16 ? 5 : m.font >= 14 ? 4 : m.font >= 12 ? 3 : 1))
    const layout = avg((m) => Math.max(0, 5 - (m.overflow > 2 ? 3 : 0) - (m.height < 24 ? 1 : 0)))
    t.detail = {
      first: round(first),
      effort,
      scroll: round(scroll),
      size: round(size),
      layout: round(layout),
    }
    t.find = Math.min(15, round(first + effort + scroll))
    t.visual = Math.min(10, round(size + layout))
    if (roundNo === 1 && route.steps.some((s) => ['select', 'filter'].includes(s.kind))) {
      try {
        t.filterChecks = await checkFilters(env, variant, device, prepare)
      } catch (error) {
        if (/net::|HTTP|Timeout|interrupt/i.test(error.message)) t.invalid = true
        else t.broken = true
        throw Error('Independent filter check · ' + error.message)
      }
    }
    t.pass = true
  } catch (e) {
    signal.throwIfAborted()
    t.issue = env.clean(s.network || e.message)
    if (
      s.network ||
      /website needs verification|ERR_|Timeout .*goto|net::|website returned HTTP/.test(t.issue)
    )
      t.invalid = true
    t.broken =
      t.broken ||
      (!t.invalid && variant.ops.length > 0 && !/budget|[Tt]imeout|closed/.test(t.issue))
    await capture('Stopped · ' + t.issue).catch(() => {})
  } finally {
    clearTimeout(watchdog)
    t.ms = Math.max(1, Math.round(duration))
    t.elapsed = Math.round(performance.now() - begin)
    t.complete = true
    await s.context.close().catch(() => {})
    env.save()
  }
  return t
}
