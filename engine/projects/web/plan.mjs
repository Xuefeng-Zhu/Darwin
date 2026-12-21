// Darwin goal-driven link shortlisting and plan freezing (pure ES module).

const STOP = new Set(
  (
    'a an and are as at be by click for from go here home how in into is it ' +
    'more new of on or our page see that the this to up view we web website site with you your 点击 查看 更多 进入 首 首页 网站 页面 请 可以 的 了 是 在 和 与 并 或 该 此 其'
  ).split(' '),
)
const norm = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
function terms(s) {
  const clean = norm(s)
  const words = clean.split(/[^\p{L}\p{N}]+/u).filter((t) => t && !STOP.has(t) && !/^\d+$/.test(t))
  for (const m of clean.matchAll(/(?=(\p{Script=Han}{2}))/gu)) words.push(m[1])
  return new Set(words)
}

// Keep a mix of relevant, deep and near-the-top links, including on single-domain sites.
export function shortlist(links, goal, limit = 100) {
  const wanted = terms(goal)
  const ranked = links
    .map((link) => {
      const tokens = terms(link.name + ' ' + new URL(link.url).pathname)
      return { link, hits: [...wanted].filter((t) => tokens.has(t)).length }
    })
    .sort((a, b) => b.hits - a.hits || b.link.y - a.link.y)
  const priority = ranked.filter((r) => r.hits).map((r) => r.link)
  const byDepth = ranked.map((r) => r.link)
  const picked = new Set(priority)
  for (let i = 0; i < byDepth.length && picked.size < limit; i++) {
    picked.add(byDepth[i])
    picked.add(byDepth[byDepth.length - 1 - i])
  }
  return [...picked].slice(0, limit)
}

export function freezePlan(links, goal, content) {
  if (!Array.isArray(links)) throw new Error('links must be an array')
  if (typeof goal !== 'string' || !goal.trim()) throw new Error('goal must be a non-empty string')
  let raw = String(content ?? '').trim()
  if (raw.startsWith('```')) raw = raw.replace(/^```[a-z]*\s*|\s*```$/gi, '').trim()
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('response is not valid JSON')
  }
  const tasksIn = parsed && Array.isArray(parsed.tasks) ? parsed.tasks : null
  if (!tasksIn) throw new Error('response must be an object with a tasks array')
  if (!tasksIn.length) throw new Error('No matching navigation task', { cause: 'unsupported' })
  if (tasksIn.length > 4) throw new Error('too many tasks (max 4)')
  const byId = new Map(links.map((l) => [String(l.id), l]))
  const tasks = [],
    ids = new Set(),
    urls = new Set()
  for (const t of tasksIn) {
    if (!t || typeof t !== 'object') throw new Error('each task must be an object')
    const id = t.id
    if (typeof id !== 'string') throw Error('Invalid ID')
    if (!byId.has(id)) throw new Error(`unknown link id: ${id || '(missing)'}`)
    if (ids.has(id)) throw new Error(`duplicate task id: ${id}`)
    if (typeof t.intent !== 'string' || !t.intent.trim())
      throw new Error(`task ${id} is missing intent`)
    if (t.intent.trim().length > 140) throw new Error(`task ${id} intent exceeds 140 characters`)
    const link = byId.get(id)
    const url = String(link.url)
    if (urls.has(url)) throw new Error(`duplicate destination URL: ${url}`)
    ids.add(id)
    urls.add(url)
    tasks.push(Object.freeze({ id, intent: t.intent.trim(), name: String(link.name ?? ''), url }))
  }
  return Object.freeze({ goal, tasks: Object.freeze(tasks) })
}
