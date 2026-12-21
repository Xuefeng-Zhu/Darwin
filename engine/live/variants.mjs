import { redact, permitted } from './policy.mjs'
const names = {
  raise: 'Move earlier within the same group',
  emphasize: 'Strengthen the existing control',
  enlarge: 'Increase text size',
  spacing: 'Improve spacing',
  expand: 'Open an existing disclosure',
  clarify: 'Clarify an existing label',
}
export function allowed(step) {
  const ops = ['emphasize', 'enlarge', 'spacing']
  if (step.group) ops.push('raise')
  if (step.expandable) ops.push('expand')
  if (
    step.renameable &&
    ['link', 'expand'].includes(step.kind) &&
    step.name.length <= 35 &&
    !/\d/.test(step.name)
  )
    ops.push('clarify')
  return ops
}
const sig = (o) => [o.at, o.type, o.label || ''].join('|')
export const fingerprint = (v) => v.ops.map(sig).sort().join(',')
export function validate(v, steps, parents = null) {
  if (
    !Array.isArray(v?.ops) ||
    v.ops.length < 1 ||
    v.ops.length > 5 ||
    typeof v.reason !== 'string' ||
    !v.reason.trim()
  )
    throw Error('Missing concrete changes.')
  const used = new Set()
  const ops = v.ops.map(({ at, type, label }) => {
    if (
      !Number.isInteger(at) ||
      !steps[at] ||
      !allowed(steps[at]).includes(type) ||
      used.has(at + ':' + type)
    )
      throw Error('Unknown or duplicate change.')
    used.add(at + ':' + type)
    if (
      type === 'clarify' &&
      (typeof label !== 'string' ||
        !label.trim() ||
        label.length > 45 ||
        /[\d<>:/]/.test(label) ||
        !permitted(label))
    )
      throw Error('Ineligible wording.')
    const op = {
      at,
      type,
      description: names[type],
      target: steps[at].name,
      ...(type === 'clarify' ? { label: label.trim() } : {}),
    }
    if (parents) {
      op.from = parents.filter((p) => p.ops.some((o) => sig(o) === sig(op))).map((p) => p.id)
      if (!op.from.length) throw Error('Unverified inheritance.')
    }
    return op
  })
  const result = { ops, reason: redact(v.reason).slice(0, 320) }
  if (
    parents &&
    new Set(ops.flatMap((o) => o.from)).size < 2 &&
    !parents.some((p) => fingerprint(p) === fingerprint(result))
  )
    throw Error('Only one parent contributed.')
  return result
}
export function validateSet(list, steps, parents = null) {
  if (!Array.isArray(list) || list.length !== (parents ? 1 : 3))
    throw Error('Unexpected number of proposals.')
  const valid = list.map((v) => validate(v, steps, parents))
  if (new Set(valid.map(fingerprint)).size !== valid.length) throw Error('Repeated proposals.')
  return valid
}
export async function propose(env, parents) {
  const { record: r } = env,
    steps = r.route.steps
  const input = {
    pastExperiments: env.previous,
    task: r.plan.criteria,
    controls: steps.map((s, i) => ({
      at: i,
      name: s.name,
      kind: s.kind,
      y: s.y,
      visible: s.visible,
      allowed: allowed(s),
    })),
    diagnosis: r.diagnosis,
    parents: parents?.map((p) => ({ id: p.id, ops: p.ops, results: p.grade })),
  }
  const prompt = [
    'Design real edits to existing controls only. Never create an answer, alter facts, add a shortcut or change the target. Each operation refers to a numbered control in this input and one of its allowed values. ' +
      JSON.stringify(names),
    'Learn from any pastExperiments without assuming the old controls or measurements still apply. Use only the explicitly allowed operations per control. When possible prioritize useful below-fold navigation items by raising them. Vary which controls you change and do not apply one operation to every variant. Avoid reordering individual products. Avoid expand unless a disclosure. Use clarify only for generic ambiguous labels, never add facts or numbers. No HTML or code. At most three operations per design. State one testable hypothesis, not a predicted score.',
    parents
      ? 'Return ONE combined design inheriting only exact (at,type,label) from the supplied passing parents. Mix contributions from at least two parents, avoid cloning any parent.'
      : 'Return THREE genuinely distinct plausible designs. Include a small evidence-based friction diagnosis referencing a specific action. No invented user behavior.',
    'JSON {"diagnosis":"...","designs":[{"reason":"...","ops":[{"at":0,"type":"...","label":"only if clarify"}]}]}',
  ].join('\n')
  let failure = ''
  for (let i = 0; i < 2; i++) {
    const v = await env.model(
      parents ? 'Recombine' : 'Design alternatives',
      prompt + failure,
      input,
    )
    try {
      const variants = validateSet(v.designs, steps, parents)
      if (!parents && typeof v.diagnosis === 'string')
        r.hypothesis = redact(v.diagnosis).slice(0, 420)
      return variants.map((v, i) => ({ id: parents ? 'E' : ['A', 'B', 'C'][i], ...v, trials: [] }))
    } catch (e) {
      failure = '\nPrevious proposal was rejected: ' + e.message
      env.log(failure.trim())
    }
  }
  throw Error('Nexus could not produce distinct valid designs. No presets were substituted.')
}
