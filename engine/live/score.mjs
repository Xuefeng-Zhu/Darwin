export function grade(rows, original = rows) {
  const D = ['desktop', 'mobile']
  const numOk = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi
  const fieldsOk = (r) =>
    numOk(r.actions, 0, Infinity) &&
    numOk(r.ms, 0, Infinity) &&
    numOk(r.find, 0, 15) &&
    numOk(r.visual, 0, 10)
  const shapeOk = (r) =>
    r &&
    typeof r === 'object' &&
    D.includes(r.device) &&
    typeof r.pass === 'boolean' &&
    typeof r.broken === 'boolean' &&
    typeof r.invalid === 'boolean'
  const fail = (reason) => ({ eligible: false, score: null, reason })
  if (!Array.isArray(rows) || !Array.isArray(original)) return fail('Missing evidence')
  const valid = rows.filter((r) => r && !r.invalid)
  const validOrig = original.filter((r) => r && !r.invalid)
  if (!rows.every(shapeOk) || !original.every(shapeOk)) return fail('Invalid evidence')
  for (const d of D) {
    for (const group of [valid, validOrig]) {
      const rounds = group.filter((r) => r.device === d)
      if (
        rounds.length !== 3 ||
        rounds.some((r) => r.complete === false) ||
        (rounds.some((r) => r.round != null) &&
          ![1, 2, 3].every((i) => rounds.some((r) => r.round === i)))
      )
        return fail('Insufficient evidence')
    }
    if (validOrig.filter((r) => r.device === d && r.pass).length === 0)
      return fail('No baseline successes')
  }
  for (const r of valid) if (r.pass && !fieldsOk(r)) return fail('Invalid trial data')
  for (const r of validOrig) if (r.pass && !fieldsOk(r)) return fail('Invalid trial data')
  const med = (a) => {
    if (!a.length) return 0
    const s = [...a].sort((x, y) => x - y)
    const m = s.length >> 1
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
  }
  const ratio = (m, b) => (m + b === 0 ? 0.5 : b / (m + b))
  const devData = {}
  let eligible = true,
    reasons = []
  for (const d of D) {
    const cur = valid.filter((r) => r.device === d)
    const base = validOrig.filter((r) => r.device === d)
    const curSucc = cur.filter((r) => r.pass)
    const baseSucc = base.filter((r) => r.pass)
    if (curSucc.length === 0) return fail('Zero successes')
    if (cur.some((r) => r.broken)) {
      eligible = false
      reasons.push(d + ' control regression')
    }
    if (curSucc.length < baseSucc.length) {
      eligible = false
      reasons.push(d + ' success rate below original')
    }
    const mActions = med(curSucc.map((r) => r.actions))
    const mMs = med(curSucc.map((r) => r.ms))
    const mFind = med(curSucc.map((r) => r.find))
    const mVisual = med(curSucc.map((r) => r.visual))
    const bActions = med(baseSucc.map((r) => r.actions))
    const bMs = med(baseSucc.map((r) => r.ms))
    const successRate = curSucc.length / cur.length
    const parts = {
      success: successRate * 40,
      steps: 20 * ratio(mActions, bActions),
      time: 15 * ratio(mMs, bMs),
      find: mFind,
      visual: mVisual,
    }
    const devScore = parts.success + parts.steps + parts.time + parts.find + parts.visual
    devData[d] = { success: curSucc.length, actions: mActions, ms: mMs, parts, devScore }
  }
  const parts = {}
  for (const k of ['success', 'steps', 'time', 'find', 'visual'])
    parts[k] = (devData.desktop.parts[k] + devData.mobile.parts[k]) / 2
  const score = Math.round(((devData.desktop.devScore + devData.mobile.devScore) / 2) * 100) / 100
  const devices = {}
  for (const d of D)
    devices[d] = { success: devData[d].success, actions: devData[d].actions, ms: devData[d].ms }
  return { eligible, score, parts, reason: eligible ? '' : reasons.join('; '), devices }
}
