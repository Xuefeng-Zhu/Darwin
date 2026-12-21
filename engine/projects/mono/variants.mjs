import { readFileSync } from 'node:fs'
import { ask } from '../../nexus.mjs'
export const base = JSON.parse(readFileSync('public/mono/checkout.json', 'utf8'))
export const presets = {
  A: {
    layout: 'single',
    address: 'prefill',
    name: 'full',
    promo: 'none',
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
  promo: ['visible', 'hidden', 'none'],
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
// Initial families constrain the search. Minimal is an intentional stress test:
// remove the promotion widget and see whether a shorter path still meets the contract.
const constraints = {
  A: { layout: 'single', review: false, name: 'full', promo: 'none' },
  B: { layout: 'guided', review: true, promo: 'visible' },
  C: { layout: 'single', review: false, address: 'card', name: 'split', promo: 'hidden' },
}
export const goals = {
  balanced: 'Minimize total clicks and field fills across guest, returning and coupon purchases.',
  guest: 'Minimize guest checkout actions first, then total actions.',
  returning: 'Minimize returning customer actions first, then total actions.',
}
export function inheritance(parents, design) {
  const valid = Object.entries(parents).filter(([, p]) => p.stats.eligible)
  return Object.fromEntries(
    Object.keys(schema).map((k) => [
      k,
      valid.filter(([, p]) => p.design[k] === design[k]).map(([id]) => id),
    ]),
  )
}
export async function propose(id, goal, parents) {
  const child = id === 'evolved'
  const domain = Object.fromEntries(
    Object.entries(schema).map(([k, options]) => [
      k,
      child
        ? [...new Set(Object.values(parents).map((p) => p.design[k]))]
        : Object.hasOwn(constraints[id], k)
          ? [constraints[id][k]]
          : options,
    ]),
  )
  const brief = child
    ? 'Recombine traits from the eligible parents below. Use their measured action counts to select a faster design. Keep the promo field accessible. In the reason, name the parents and the specific traits inherited. ' +
      JSON.stringify(parents)
    : 'Explore checkout family ' +
      id +
      '. ' +
      {
        A: 'Minimal stress test. The coupon control is deliberately omitted. Optimize actions subject to this constraint.',
        B: 'Guided with an exposed coupon. Optimize data entry for guest checkouts.',
        C: 'Express prioritizes the saved address. Choose a visually clear color.',
      }[id]
  const prompt = `Design a checkout using only the allowed values for this trial. ${goals[goal]}
Baseline: ${JSON.stringify(base)}. Allowed values: ${JSON.stringify(domain)}. A guided layout requires review=true and three steps. Single layout adds a second step if review=true. Card address lets returning buyers order immediately with the option to edit. Prefill shows their saved details in form fields, button needs one click. Guests enter all fields. Split name costs two fills, full costs one. Coupon scenario is a guest purchase. Visible promo takes a fill and click. Hidden promo requires one extra click. None removes the field. Tone only affects color.
${brief}
Return ONLY a JSON object with layout,address,name,promo,review (boolean),tone,reason (a short English sentence). Each trait must be a single allowed value. No markdown.`
  const { content, ...metadata } = await ask(prompt)
  const obj = JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))
  const design = validate(obj)
  for (const [k, options] of Object.entries(domain))
    if (!options.includes(design[k])) throw Error('Invalid trait for this round: ' + k)
  return { design, reason: String(obj.reason || '').slice(0, 240), ...metadata }
}
export function evolve(parents) {
  const valid = Object.values(parents).filter((p) => p.stats.eligible)
  if (!valid.length) throw Error('No eligible checkout designs')
  const fastest = (key) => [...valid].sort((a, b) => a.costs[key] - b.costs[key])[0].design
  const best = (k, preferred) =>
    valid.find((p) => p.design[k] === preferred)?.design[k] ?? fastest('guest')[k]
  return validate({
    ...fastest('guest'),
    address: fastest('returning').address,
    name: best('name', 'full'),
    promo: best('promo', 'visible'),
  })
}
