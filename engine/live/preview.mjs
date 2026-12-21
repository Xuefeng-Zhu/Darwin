import { randomUUID } from 'node:crypto'
import { openBrowser, visitor } from './policy.mjs'
import { startPage, inspect, resolveControl, act, shot, find } from './browser.mjs'
import { prepare } from './trial.mjs'
import { verifyEvidence } from './brain.mjs'

export function previewManager() {
  let session,
    busy = false
  async function close() {
    const prev = session
    if (!prev) return
    session = null
    clearTimeout(prev.timer)
    prev.controller.abort()
    await prev.browser?.close().catch(() => {})
  }
  async function update(r, body) {
    if (!body.begin && (!session || session.run !== r.id || session.id !== body.session))
      throw Error('Preview expired. Open a fresh session.')
    if (busy) throw Error('Preview busy.')
    busy = true
    try {
      if (body.begin) {
        await close()
        const variant = r.variants.find((v) => v.id === body.version)
        if (
          !['desktop', 'mobile'].includes(body.device) ||
          !variant?.trials.some((t) => t.pass && t.device === body.device)
        )
          throw Error('Choose a version with a verified route.')
        const controller = new AbortController()
        const env = {
          id: randomUUID(),
          run: r.id,
          controller,
          start: r.start,
          signal: controller.signal,
          cache: new Map(),
          index: 0,
          variant,
        }
        session = env
        env.browser = await openBrowser()
        env.s = await visitor(env, body.device)
        await startPage(env.s)
      }
      if (!session || session.run !== r.id || (!body.begin && session.id !== body.session))
        throw Error('Preview expired. Open a fresh session.')
      const a = session,
        { s } = a
      clearTimeout(a.timer)
      a.timer = setTimeout(() => void close(), 120000)
      if (!body.begin) {
        if (body.stop) {
          await close()
          return { closed: true }
        }
        if (!a.control || body.token !== a.token)
          throw Error('This control is no longer available.')
        const info = await inspect(s)
        if (info.url !== a.url) throw Error('Page changed. Start again.')
        const current = resolveControl(info, a.control)
        if (body.scroll) {
          await s.page.evaluate(
            (d) => scrollBy({ top: d * innerHeight * 0.65, behavior: 'instant' }),
            body.scroll < 0 ? -1 : 1,
          )
        } else {
          if (!current.visible) throw Error('The verified control is not fully visible.')
          const step = r.route.steps[a.index]
          if (body.value != null && body.value !== step.value)
            throw Error('Only the tested value is available.')
          await act(s, current, step.value)
          a.index++
          a.control = null
        }
      }
      let step = r.route.steps[a.index]
      let info = await inspect(s)
      let target, ok, restriction
      while (step) {
        if (!a.control) {
          if (info.url !== step.page)
            restriction = 'The route changed. Unverified controls are paused.'
          else {
            const change = await prepare(s, step, a.variant, a.index)
            if (step.kind === 'expand' && change.changes.some((o) => o.type === 'expand')) {
              step = r.route.steps[++a.index]
              info = await inspect(s)
              continue
            }
            a.control = change.c
          }
        }
        if (a.control) {
          const c = resolveControl(await inspect(s), a.control)
          const box = await find(s, c).boundingBox()
          target = {
            name: c.name,
            kind: c.kind,
            value: step.value,
            options: step.value ? [step.value] : [],
            visible: c.visible,
            box,
          }
        }
        break
      }
      if (!step) {
        ok = info.url === r.route.evidence.url && verifyEvidence(info, r.route.evidence.quotes)
        if (!ok)
          restriction =
            'The current content differs from the saved evidence. No further actions are permitted.'
      }
      a.url = info.url
      a.token = randomUUID()
      return {
        session: a.id,
        token: a.token,
        step: a.index,
        target,
        ok,
        restriction,
        url: a.url,
        viewport: { width: info.width, height: info.height },
        image: 'data:image/jpeg;base64,' + (await shot(s)).toString('base64'),
      }
    } catch (e) {
      await close()
      throw Error(String(e.message).split('\n')[0].slice(0, 180))
    } finally {
      busy = false
    }
  }
  return { update, close }
}
