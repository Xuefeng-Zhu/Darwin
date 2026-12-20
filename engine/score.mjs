const IDS = ['guest', 'returning', 'coupon', 'badCoupon', 'badZip', 'duplicate', 'mobile', 'edit']
const PURCHASE = ['guest', 'returning', 'coupon']
const isValidActions = (actions) => Number.isInteger(actions) && actions >= 0

export function summarize(checks) {
  const byId = new Map()
  if (Array.isArray(checks)) {
    for (const check of checks) {
      if (!check || typeof check.id !== 'string') continue
      if (!byId.has(check.id)) byId.set(check.id, [])
      byId.get(check.id).push(check)
    }
  }

  const once = (id) => {
    const entries = byId.get(id)
    return entries && entries.length === 1 ? entries[0] : null
  }

  const passed = IDS.reduce((count, id) => count + (once(id)?.pass === true ? 1 : 0), 0)

  const purchases = PURCHASE.map(once)
  const actions = purchases.every((check) => check && isValidActions(check.actions))
    ? purchases.reduce((sum, check) => sum + check.actions, 0)
    : 0

  const eligible =
    checks?.length === IDS.length &&
    IDS.every((id) => {
      const check = once(id)
      return check && check.pass === true && isValidActions(check.actions)
    }) &&
    purchases.every((check) => check.actions > 0)

  return { passed, total: IDS.length, eligible, actions }
}

const rank = (id) => (id === 'baseline' ? 0 : id === 'evolved' ? 1 : 2)
const beatsTie = (a, b) => {
  const ra = rank(a),
    rb = rank(b)
  return ra !== rb ? ra < rb : a < b
}

export function chooseWinner(results) {
  if (!results || typeof results !== 'object') return null

  let best = null
  for (const [id, checks] of Object.entries(results)) {
    const summary = summarize(checks)
    if (!summary.eligible) continue

    if (
      !best ||
      summary.actions < best.actions ||
      (summary.actions === best.actions && beatsTie(id, best.id))
    ) {
      best = { id, actions: summary.actions }
    }
  }

  return best ? best.id : null
}
