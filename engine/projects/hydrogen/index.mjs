import { readFileSync } from 'node:fs'
import { ask } from '../../nexus.mjs'
import { exercise, scenarios } from './check.mjs'
import { catalog } from './ledger.mjs'
const base = JSON.parse(readFileSync('public/hydrogen/flow.json'))
const presets = {
  A: { picker: 'default', route: 'direct', address: 'saved', review: false, accent: 'black' },
  B: { picker: 'buttons', route: 'drawer', address: 'manual', review: true, accent: 'pine' },
  C: { picker: 'menu', route: 'direct', address: 'saved', review: false, accent: 'blue' },
}
const constraints = {
  A: ['picker', 'route', 'review'],
  B: ['picker', 'review'],
  C: ['picker', 'route', 'review'],
}
const space = {
  picker: ['buttons', 'menu', 'default'],
  route: ['bag', 'drawer', 'direct'],
  address: ['manual', 'saved'],
  review: [true, false],
  accent: ['black', 'pine', 'blue'],
}
function domain(id, parents) {
  return Object.fromEntries(
    Object.entries(space).map(([key, options]) => [
      key,
      id === 'evolved'
        ? [...new Set(Object.values(parents).map((v) => v.design[key]))]
        : constraints[id].includes(key)
          ? [presets[id][key]]
          : id === 'B' && key === 'route'
            ? ['bag', 'drawer']
            : options,
    ]),
  )
}
export function validate(id, raw, parents) {
  const d = {}
  for (const [key, options] of Object.entries(domain(id, parents))) {
    if (!options.includes(raw[key])) throw Error('Invalid Hydrogen option: ' + key)
    d[key] = raw[key]
  }
  return d
}
async function propose(id, goal, parents) {
  const prompt = `Optimize the Hydrogen snowboard shopping flow. The shopper must receive their exact size. Minimize total actions for guest 158cm, returning 160cm and guest 154cm. Each task begins on the product page. The default selection is 154cm. Buttons require one click to change size. Menu requires two. Default removes size controls (deliberate stress test only). Bag takes 3 clicks to reach shipping, drawer takes 2, direct takes 1. Saved fills three address fields for returning customers. Review adds a click. Accent is visual. Choose a single value from each allowed set: ${JSON.stringify(domain(id, parents))}. ${parents ? 'Build a child combining the strongest traits from both verified candidates, using these real measurements: ' + JSON.stringify(parents) : 'Generate design ' + id + ' under the given constraints.'} Return only JSON with fields picker,route,address,review (boolean),accent,reason (a short English sentence). No code.`
  const { content, ...meta } = await ask(prompt)
  const result = parseDesign(id, content, parents)
  return { ...result, ...meta }
}
// The response schema is flat. Treat commentary and repeated objects as untrusted text.
export function parseDesign(id, content, parents) {
  for (const [chunk] of content.matchAll(/\{(?:[^{}"\\]|"(?:[^"\\]|\\.)*")*\}/gs)) {
    try {
      const obj = JSON.parse(chunk)
      return { design: validate(id, obj, parents), reason: String(obj.reason || '').slice(0, 256) }
    } catch {
      /* Try the next complete candidate. */
    }
  }
  return {
    design: id === 'evolved' ? evolve(parents) : presets[id],
    fallback: true,
    reason:
      'Invalid model output. Used a local ' +
      (id === 'evolved' ? 'combination of verified traits.' : 'preset.'),
  }
}
function evolve(parents) {
  const list = Object.values(parents).sort((a, b) => a.stats.actions - b.stats.actions)
  const design = { ...list[0].design }
  for (const [key, val] of Object.entries({
    picker: 'buttons',
    route: 'direct',
    address: 'saved',
    review: false,
  }))
    if (list.some((p) => p.design[key] === val)) design[key] = val
  return validate('evolved', design, parents)
}
export const hydrogen = {
  id: 'hydrogen',
  version: 2,
  title: 'Hydrogen shopping lab',
  subtitle:
    'Buy the 158 cm snowboard. Verify the size, price and quantity before selecting a winner.',
  labels: { A: 'Quick buy', B: 'Size buttons', C: 'Express' },
  scenarios,
  paths: ['target', 'repeat', 'standard'],
  defaultPath: 'target',
  goals: { balanced: 'Minimize clicks and fills across three snowboard orders.' },
  catalog,
  base,
  presets,
  propose,
  evolve,
  exercise,
  inheritance: (parents, design) =>
    Object.fromEntries(
      Object.keys(space).map((key) => [
        key,
        Object.keys(parents).filter((id) => parents[id].design[key] === design[key]),
      ]),
    ),
  file: 'public/hydrogen/flow.json',
  page: '/snow.html',
  details:
    'Official Shopify Hydrogen SDK. Catalog snapshot from hydrogen.shop. Cart, shipping and test order confirmation run locally. No money changes hands.',
  footer:
    'Shopify Hydrogen · Local test orders only · Sizes and prices recorded from hydrogen.shop',
  baselineReason:
    'Reference Hydrogen test storefront. The selected variant, quantity and price are checked against the imported catalog.',
  localReason: 'Recombine the size selector and checkout controls available in passing designs.',
}
