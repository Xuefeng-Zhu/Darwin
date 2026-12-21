import { visitor } from './policy.mjs'
import { startPage, find, inspect, resolveControl, act, settle } from './browser.mjs'

// This is a separate, unscored visit. No extra option values are sent to the designer.
export async function checkFilters(env, variant, device, prepare) {
  const steps = env.record.route.steps
  if (!steps.some((s) => ['filter', 'select'].includes(s.kind))) return []
  const checks = []
  const s = await visitor(env, device)
  try {
    await startPage(s)
    for (const [index, step] of steps.entries()) {
      let { c, changes } = await prepare(s, step, variant, index)
      if (['filter', 'select'].includes(step.kind)) {
        const initial = await find(s, c).evaluate((e) => ({
          checked: e.checked,
          radio: e.type === 'radio',
          index: e.selectedIndex,
          label: e.selectedOptions?.[0]?.label,
        }))
        const other =
          c.kind === 'select'
            ? c.options.find((v) => v !== step.value && v !== initial.label)
            : null
        if (initial.radio || (c.kind === 'select' && !other)) {
          checks.push({
            index,
            label: c.name,
            result: 'No reversible alternate setting. Only the requested path was tested.',
          })
        } else {
          await act(s, c, other || '')
          c = resolveControl(await inspect(s), c)
          const changed = await find(s, c).evaluate((e) => ({
            checked: e.checked,
            label: e.selectedOptions?.[0]?.label,
          }))
          if (c.kind === 'select' ? changed.label !== other : changed.checked === initial.checked)
            throw Error('Filter failed to change: ' + c.name)
          if (c.kind === 'select') {
            if (
              initial.index < 0 ||
              !(await find(s, c).evaluate((e, x) => e.options[x.index]?.label === x.label, initial))
            )
              throw Error('Filter reset target has changed.')
            await find(s, c).selectOption({ index: initial.index })
            await settle(s)
          } else await act(s, c)
          c = resolveControl(await inspect(s), c)
          const restored = await find(s, c).evaluate(
            (e, x) =>
              e.tagName === 'SELECT' ? e.selectedIndex === x.index : e.checked === x.checked,
            initial,
          )
          if (!restored) throw Error('Filter failed to reset: ' + c.name)
          checks.push({
            index,
            label: c.name,
            result: 'Changed to ' + (other || 'opposite state') + ' and restored initial state.',
          })
        }
      }
      if (!changes.some((o) => o.type === 'expand')) await act(s, c, step.value)
    }
    return checks
  } finally {
    await s.context.close().catch(() => {})
  }
}
