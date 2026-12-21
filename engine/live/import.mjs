import { checkUrl, permitted, redact, tidy } from './policy.mjs'

// A portable test can describe a route, never supply executable changes or prior scores.
export function readTask(task) {
  const text = (s, n) => typeof s === 'string' && s.length <= n && s.trim() && tidy(s) === redact(s)
  if (task?.schema !== 'darwin.test.1' || !text(task.url, 2048) || !text(task.goal, 500))
    throw Error('Invalid test file.')
  const url = checkUrl(task.url).href
  const { conditions, steps, expected } = task
  if (
    !Array.isArray(conditions) ||
    !conditions.length ||
    conditions.length > 6 ||
    conditions.some((c) => !text(c, 300)) ||
    !Array.isArray(steps) ||
    !steps.length ||
    steps.length > 7
  )
    throw Error('Missing task conditions or steps.')
  const start = checkUrl(steps[0].page).href
  const origin = new URL(start).origin
  if (new URL(url).hostname !== new URL(start).hostname)
    throw Error('Use the final canonical website address for portable tests.')
  const path = steps.map((s) => {
    if (
      !['search', 'link', 'expand', 'filter', 'select'].includes(s.kind) ||
      !text(s.name, 175) ||
      !permitted(s.name) ||
      !/^([0-9a-f]{16})-\d+$/.test(s.key)
    )
      throw Error('Unrecognized control in saved task.')
    const value = s.value || ''
    if (value && (!['search', 'select'].includes(s.kind) || !text(value, 120) || !permitted(value)))
      throw Error('Unrecognized saved value.')
    return { name: s.name, key: s.key, kind: s.kind, value, page: checkUrl(s.page, origin).href }
  })
  if (
    !Array.isArray(expected?.quotes) ||
    expected.quotes.length !== conditions.length ||
    expected.quotes.some((q) => !text(q, 400))
  )
    throw Error('Missing original content checks.')
  return {
    url,
    goal: task.goal,
    start,
    plan: { goal: task.goal, criteria: conditions, terms: [] },
    route: {
      steps: path,
      device: 'desktop',
      evidence: {
        url: checkUrl(expected.url, origin).href,
        quotes: expected.quotes,
        answer: 'Saved quotations matched the current website.',
      },
    },
    variants: [],
  }
}
