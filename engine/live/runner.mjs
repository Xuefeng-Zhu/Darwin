import { randomUUID } from 'node:crypto'
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  renameSync,
  existsSync,
  readdirSync,
} from 'node:fs'
import { openBrowser, checkUrl, resolveStart, redact, tidy, viewports } from './policy.mjs'
import { brain, contract, explore, replayPath } from './brain.mjs'
import { grade } from './score.mjs'
import { propose, fingerprint } from './variants.mjs'
import { trial } from './trial.mjs'

export const root = '.data/workspace/'
mkdirSync(root, { recursive: true })
export const uuid = (s) =>
  typeof s === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s)
const stamp = () => new Date().toISOString()
const clean = (s) =>
  redact(String(s).split('\n')[0])
    .replace(/https?:\/\/\S+/gi, 'the page')
    .slice(0, 205)
function store(r) {
  const dir = root + r.id + '/'
  writeFileSync(dir + 'state.tmp', JSON.stringify(r), { mode: 0o600 })
  renameSync(dir + 'state.tmp', dir + 'report.json')
}
export function history() {
  const entries = []
  for (const id of readdirSync(root)) {
    if (!uuid(id) || !existsSync(root + id + '/report.json')) continue
    try {
      const r = JSON.parse(readFileSync(root + id + '/report.json', 'utf8'))
      if (r.id !== id) continue
      entries.push(r)
    } catch {}
  }
  return entries.sort((a, b) => b.created.localeCompare(a.created))
}
export function create({ url, goal, source, action = 'new' }) {
  if (source) {
    url = source.url
    goal = source.goal
  }
  if (typeof url !== 'string' || typeof goal !== 'string' || !goal.trim() || goal.length > 500)
    throw Error('Provide a public address and one goal, up to 500 characters.')
  if (redact(goal) !== tidy(goal))
    throw Error('Remove emails, secrets or identifiers from this public task.')
  const start = checkUrl(url.trim())
  const r = {
    id: randomUUID(),
    version: 1,
    created: stamp(),
    url: start.href,
    host: start.hostname,
    goal: tidy(goal),
    action,
    source: source?.id,
    status: 'running',
    phase: 'Open',
    events: [],
    routes: [],
    variants: [],
    calls: [],
    limits: { steps: 7, actions: 32, calls: 32, minutes: 18 },
    viewports,
  }
  mkdirSync(root + r.id, { mode: 0o700 })
  store(r)
  return r
}
export function choose(r) {
  const base = r.variants.find((v) => v.id === 'Original')
  if (!base?.grade?.eligible)
    return { winner: null, verdict: 'No comparable baseline. Inspect the evidence.' }
  const pool = r.variants.filter((v) => v.grade?.eligible && !v.repeatOf)
  const best = pool.reduce((a, b) => (b.grade.score > a.grade.score ? b : a), base)
  if (best === base)
    return { winner: base.id, verdict: 'Keep the original. No qualified improvement.' }
  return { winner: best.id, verdict: 'Recommended · ' + best.id }
}
export function environment(record, signal) {
  const env = {
    record,
    signal,
    cache: new Map(),
    clean,
    start: record.start,
    save: () => store(record),
    frameName: () => randomUUID() + '.jpg',
    path: (f) => root + record.id + '/' + f,
    log(message) {
      record.events.push({ time: stamp(), message: clean(message) })
      env.save()
    },
    phase(name) {
      record.phase = name
      env.log(name)
    },
  }
  env.model = brain(env)
  return env
}
function diagnose(r) {
  return r.route.steps.map((s, i) => ({
    at: i,
    name: s.name,
    observation: s.visible
      ? 'Visible when this page opened.'
      : 'Outside the initial visible area or covered.',
    y: s.y,
    action: s.kind,
    step: i + 1,
  }))
}
async function discover(env) {
  const r = env.record
  env.phase('Understand')
  r.plan = await contract(env)
  env.phase('Explore')
  const first = await explore(env)
  if (!first.evidence && /Nexus/.test(first.issue)) throw Error(first.issue)
  const avoid = [first.steps[0]?.name].filter(Boolean)
  if (avoid.length) {
    await explore(env, 'desktop', avoid, 'Alternate path').catch((e) => {
      env.signal.throwIfAborted()
      env.log(e.message)
    })
  }
  const valid = r.routes
    .filter((route) => route.evidence)
    .sort((a, b) => a.frames.length - b.frames.length)
  r.route = valid[0]
  if (!r.route) throw Error(first.issue || 'Original site could not be verified.')
  r.diagnosis = diagnose(r)
  env.log('Verified original · ' + r.route.steps.length + ' controls · ' + r.route.evidence.answer)
  if (!r.route.steps.length) {
    r.verdict = 'The starting page already answers the goal. No route to shorten.'
    return false
  }
  return true
}
export function assess(r, variant) {
  const base = r.variants[0]
  variant.grade = grade(variant.trials, base.trials)
  return variant.grade
}
async function measure(env, variants) {
  const { record: r, signal } = env
  for (const v of variants) if (!r.variants.includes(v)) r.variants.push(v)
  for (let i = 1; i <= 3; i++) {
    const ordered = [
      ...variants.slice(i % variants.length),
      ...variants.slice(0, i % variants.length),
    ]
    for (const v of ordered) {
      signal.throwIfAborted()
      env.log(v.id + ' · desktop + mobile · round ' + i + '/3')
      const settled = await Promise.allSettled(
        Object.keys(viewports).map(async (device) => {
          const t = await trial(env, v, device, i)
          if (t.invalid) {
            env.log(v.id + ' · ' + device + ' · external interruption, one fresh attempt')
            await trial(env, v, device, i)
          }
        }),
      )
      for (const result of settled) if (result.status === 'rejected') throw result.reason
    }
  }
  for (const v of variants) {
    const g = assess(r, v)
    env.log(v.id + (g.eligible ? ' · ' + g.score + '/100' : ' · excluded · ' + g.reason))
  }
}

export async function runLive(record, controller = new AbortController(), source) {
  const r = record,
    timeout = AbortSignal.timeout(r.limits.minutes * 60000)
  const signal = AbortSignal.any([controller.signal, timeout])
  const env = environment(r, signal)
  const close = () => env.browser?.close().catch(() => {})
  signal.addEventListener('abort', close, { once: true })
  try {
    env.phase('Open')
    r.start = env.start = await resolveStart(r.url, signal)
    env.browser = await openBrowser()
    signal.throwIfAborted()
    const retest = ['retest', 'verify'].includes(r.action)
    if (retest) {
      if (!source.route || !source.plan || source.start !== r.start)
        throw Error('Original site or route has changed. Start a fresh experiment.')
      r.plan = source.plan
      r.route = source.route
      r.diagnosis = source.diagnosis
      r.hypothesis = source.hypothesis
      r.routes = [{ ...source.route, status: 'checking', frames: [], tag: 'Saved path' }]
      r.route = r.routes[0]
      env.phase('Revalidate')
      if (!(await replayPath(env, r.route, 'desktop'))) {
        r.route = null
        throw Error('Cannot reuse the saved route. ' + r.routes[0].issue)
      }
      if (!r.route.steps.length) {
        r.status = 'done'
        r.verdict = 'The starting page still answers the goal.'
        return
      }
    } else if (!(await discover(env))) {
      r.status = 'done'
      return
    }
    const base = {
      id: 'Original',
      ops: [],
      reason: 'Best verified route on the unmodified public website.',
      trials: [],
    }
    let candidates = []
    if (retest)
      candidates =
        r.action === 'verify'
          ? []
          : source.variants
              .filter((v) => v.id !== 'Original')
              .map(({ id, ops, reason, repeatOf }) => ({ id, ops, reason, repeatOf, trials: [] }))
    else {
      if (r.action === 'evolve' && source?.variants) {
        env.previous = source.variants
          .filter((v) => v.ops.length && v.grade)
          .map((v) => ({
            changes: v.ops.map((o) => [o.target, o.type]),
            score: v.grade.score,
            qualified: v.grade.eligible,
          }))
      }
      env.phase('Design')
      candidates = await propose(env)
    }
    env.phase('Test')
    await measure(env, [base, ...candidates])
    if (!retest) {
      const parents = candidates.filter((v) => v.grade.eligible)
      r.parents = parents.map((p) => p.id)
      if (parents.length >= 2) {
        env.phase('Evolve')
        const [child] = await propose(env, parents)
        child.repeatOf = parents.find((p) => fingerprint(p) === fingerprint(child))?.id
        if (child.repeatOf) env.log('Repeated configuration · retest of ' + child.repeatOf)
        await measure(env, [child])
      } else env.log('Fewer than two eligible parents. No recombination.')
    } else r.parents = source.parents
    signal.throwIfAborted()
    Object.assign(r, choose(r))
    if (r.action === 'verify') {
      const passed = base.trials.filter((t) => t.pass && !t.invalid).length
      r.winner = null
      r.verdict = base.grade.eligible
        ? 'Current website verified · ' + passed + '/6 passes'
        : 'Current website · ' + (base.grade.reason || 'verification incomplete')
    }
    env.phase('Report')
    env.log(r.verdict)
    r.status = 'done'
  } catch (e) {
    r.status = controller.signal.aborted ? 'stopped' : 'blocked'
    r.issue = controller.signal.aborted
      ? 'Stopped by user'
      : timeout.aborted
        ? 'Time budget reached'
        : clean(e.message)
    env.log(r.issue)
  } finally {
    signal.removeEventListener('abort', close)
    await close()
    r.ended = stamp()
    env.save()
  }
}
