const LAYOUTS = ['bar', 'menu', 'dock'],
  TONES = ['ink', 'teal', 'violet', 'ocean']
const stripFences = (s) => {
  const t = s.trim()
  const m = t.match(/^```[a-zA-Z]*\n?([\s\S]*?)\n?```$/)
  return m ? m[1] : t
}

export function validateBatch(content, paths, parents = null) {
  let data
  try {
    data = JSON.parse(stripFences(content))
  } catch {
    throw new Error('invalid JSON')
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.designs))
    throw new Error('missing designs array')
  const pathSet = new Set(paths)
  const out = data.designs.map((d) => {
    if (!d || typeof d !== 'object') throw new Error('design must be object')
    const { layout, tone, links, reason } = d
    if (!LAYOUTS.includes(layout)) throw new Error('invalid layout')
    if (!TONES.includes(tone)) throw new Error('invalid tone')
    if (!Array.isArray(links) || links.length === 0) throw new Error('links must be nonempty array')
    if (new Set(links).size !== links.length) throw new Error('duplicate links')
    for (const l of links)
      if (typeof l !== 'string' || !pathSet.has(l)) throw new Error('invalid link')
    if (typeof reason !== 'string' || !reason.trim() || reason.length > 300)
      throw new Error('invalid reason')
    return { design: { layout, tone, links: [...links] }, reason }
  })
  if (parents) {
    if (out.length !== 1) throw new Error('expected one design')
    const { design } = out[0]
    const ps = Object.values(parents)
    if (!ps.length) throw new Error('no parents')
    const layouts = new Set(ps.map((p) => p.design.layout))
    const tones = new Set(ps.map((p) => p.design.tone))
    const linkUnion = new Set(ps.flatMap((p) => p.design.links))
    if (!layouts.has(design.layout)) throw new Error('layout not from parent')
    if (!tones.has(design.tone)) throw new Error('tone not from parent')
    for (const l of design.links) if (!linkUnion.has(l)) throw new Error('link not in parent union')
  } else {
    if (out.length !== 3) throw new Error('expected three designs')
    const keys = out.map((o) => JSON.stringify([o.design.layout, o.design.links]))
    if (new Set(keys).size !== 3) throw new Error('designs not distinct')
  }
  return out
}
