import { readFileSync } from 'node:fs'
import { ask } from '../../nexus.mjs'
export const base = JSON.parse(readFileSync('public/mono/checkout.json', 'utf8'))
export const presets = {
  A: {
    layout: 'single',
    address: 'prefill',
    name: 'full',
    promo: 'hidden',
    review: false,
    tone: 'ink',
  },
  B: {
    layout: 'guided',
    address: 'button',
    name: 'full',
    promo: 'visible',
    review: true,
    tone: 'navy',
  },
  C: {
    layout: 'single',
    address: 'card',
    name: 'split',
    promo: 'hidden',
    review: false,
    tone: 'blue',
  },
}
const schema = {
  layout: ['single', 'guided'],
  address: ['button', 'prefill', 'card'],
  name: ['full', 'split'],
  promo: ['visible', 'hidden'],
  review: [true, false],
  tone: ['ink', 'blue', 'navy'],
}
export function validate(obj) {
  const out = {}
  for (const [key, options] of Object.entries(schema)) {
    if (!options.includes(obj?.[key])) throw Error('Invalid checkout parameter: ' + key)
    out[key] = obj[key]
  }
  if (out.layout === 'guided' && !out.review) throw Error('Guided checkout requires review')
  return out
}
const styles = {
  A: 'One page. Require single layout, prefill address (editable even when known), review false, ink. Minimize guest data entry.',
  B: 'Guided. Require guided layout, review true, navy. Choose a coupon-friendly flow. Keep steps simple.',
  C: 'Express. Require card address, single layout, blue, hidden promo and split name. Prioritize a returning buyer and their saved address.',
}
export const goals = {
  balanced: 'Minimize total clicks and field fills across guest, returning and coupon purchases.',
  guest: 'Minimize guest checkout actions first, then total actions.',
  returning: 'Minimize returning customer actions first, then total actions.',
}
export async function propose(id, goal, parents) {
  const rule =
    id === 'evolved'
      ? 'Evolve the parents from these observed results: ' +
        JSON.stringify(parents) +
        '. Inherit the most efficient traits, combine at least two parent designs, and optimize the three paths. Prefer a distinct combination.'
      : styles[id]
  const prompt = `You are designing a real checkout in a constrained component system. ${goals[goal]}
Baseline: ${JSON.stringify(base)}. Design space: ${JSON.stringify(schema)}. A guided layout always has review=true and three steps. Single layout adds a second step if review=true. Card address lets returning buyers order immediately with the option to edit. Prefill shows their saved details in form fields, button needs a click. Guest buyers enter all fields. Split name costs two fills; full costs one. The coupon scenario is a guest purchase. Hidden promo needs a click to reveal. Color is visual only.
${rule}
Respond ONLY with one JSON object of 7 fields: layout,address,name,promo,review (boolean),tone,reason (one short sentence in English). Choose a single allowed value for each field. Do not use markdown.`
  const { content, ...metadata } = await ask(prompt)
  const obj = JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))
  const design = validate(obj)
  if (id !== 'evolved') {
    const pinned = {
      A: ['layout', 'address', 'review', 'tone'],
      B: ['layout', 'review', 'tone'],
      C: ['address', 'layout', 'tone', 'promo', 'name'],
    }[id]
    for (const key of pinned)
      if (design[key] !== presets[id][key]) throw Error('Nexus changed a fixed control: ' + key)
  }
  return { design, reason: String(obj.reason || '').slice(0, 240), ...metadata }
}
export function evolve(parents) {
  const best = (path) =>
    Object.values(parents)
      .filter((p) => p.stats.eligible)
      .sort((a, b) => a.costs[path] - b.costs[path])[0]?.design
  const guest = best('guest') || presets.A,
    repeat = best('returning') || presets.C
  return {
    ...guest,
    address: repeat.address === 'button' ? 'card' : repeat.address,
    promo: 'visible',
    tone: 'blue',
  }
}
