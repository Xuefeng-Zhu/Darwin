import { exercise, scenarios } from './check.mjs'
import { base, presets, goals, propose, evolve, inheritance } from './variants.mjs'
export const mono = {
  id: 'mono',
  title: 'Checkout evolution',
  inheritance,
  version: 2,
  subtitle: 'Cut checkout steps. Keep every discount, address and order correct.',
  labels: { A: 'Minimal', B: 'Guided', C: 'Express' },
  scenarios,
  paths: ['guest', 'returning', 'coupon'],
  defaultPath: 'coupon',
  base,
  presets,
  goals,
  propose,
  evolve,
  exercise,
  file: 'public/mono/checkout.json',
  page: '/mono/index.html',
  details:
    'Every design uses the same $149 cart, demo card, address book and order logic. MONO10 takes 10% off.',
  footer: 'Mono demo store · Simulated orders only · No payments. Try MONO10 for 10% off.',
}
