import { createHash } from 'node:crypto'
import { checkUrl, permitted, redact, tidy } from './policy.mjs'

export const keyOf = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)
export const pause = (ms) => new Promise((done) => setTimeout(done, ms))
export async function settle(s) {
  const { page, signal } = s
  signal.throwIfAborted()
  await page.waitForLoadState('domcontentloaded', { timeout: 12000 })
  await page.waitForLoadState('load', { timeout: 2500 }).catch(() => {})
  await pause(180)
  if (s.network) throw Error(s.network)
  checkUrl(page.url(), s.origin)
  if (await page.locator('input[type=password]:visible, iframe[src*="captcha"]:visible').count())
    throw Error('Login or verification required.')
}
export async function startPage(s) {
  await s.page.goto(s.start, { waitUntil: 'domcontentloaded', timeout: 18000 })
  await settle(s)
}
export async function shot(s, path) {
  return s.page.screenshot({
    path,
    type: 'jpeg',
    quality: 72,
    animations: 'disabled',
    timeout: 8500,
    mask: [s.page.locator('input:not([type=search]),textarea,[contenteditable=true]')],
  })
}
export function describeDocument() {
  const clean = (x) =>
    String(x || '')
      .replace(/\s+/g, ' ')
      .trim()
  const visible = (e) =>
    e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    e.getBoundingClientRect().width > 1 &&
    e.getBoundingClientRect().height > 1
  const main =
    document.querySelector('main,[role=main],.maincontent,.body,.content,#content') || document.body
  const breadcrumb = clean(
    document.querySelector('[aria-label*=breadcrumb i],.breadcrumb,.breadcrumbs')?.innerText,
  )
  const text = clean(breadcrumb + ' ' + main.innerText)
  const heading = clean(document.querySelector('h1')?.innerText)
  const nodes = [
    ...document.querySelectorAll(
      'a[href],summary,input,select,button[aria-expanded],button[aria-controls]',
    ),
  ]
  const controls = []
  for (const [n, e] of nodes.entries()) {
    if (e.disabled || !visible(e)) continue
    let kind = '',
      url = '',
      options = []
    const title = clean(
      e.getAttribute('aria-label') ||
        e.getAttribute('title') ||
        (e.tagName === 'SELECT' && e.labels?.[0]?.innerText) ||
        e.innerText ||
        e.labels?.[0]?.innerText ||
        e.placeholder ||
        e.name ||
        e.querySelector('img')?.alt,
    )
    if (!title || title.length > 175) continue
    const form = e.form
    const search = /search|query|keyword|查找|搜索|检索|\bq\b/i.test(
      [e.type, e.name, e.placeholder, title].join(' '),
    )
    const filter =
      /filter|sort|colour|color|size|category|price|brand|range|language|year|筛选|排序|尺码|价格|分类/i.test(
        [
          e.name,
          title,
          e.closest('fieldset')?.querySelector('legend')?.textContent,
          e.closest('[class*=filter]')?.className,
        ].join(' '),
      )
    if (e.matches('a')) {
      if (
        e.hasAttribute('download') ||
        !/^https?:/.test(e.href) ||
        e.href === location.href ||
        e.href === location.href + '#'
      )
        continue
      kind = 'link'
      url = e.href
    } else if (
      e.matches('summary') ||
      (!form &&
        e.matches('button') &&
        /menu|toggle|navigation|filter|expand|目录|菜单|筛选/i.test(title))
    )
      kind = 'expand'
    else if (
      (!form || form.method === 'get') &&
      e.matches('input[type=search],input[type=text],input:not([type])') &&
      search
    ) {
      kind = 'search'
      url = form?.action || location.href
    } else if (filter && (!form || form.method === 'get') && e.matches('select')) {
      kind = 'select'
      url = form?.action || location.href
      options = [...e.options]
        .filter((o) => !o.disabled && o.value)
        .map((o) => clean(o.label))
        .slice(0, 70)
    } else if (
      filter &&
      (!form || form.method === 'get') &&
      e.matches('input[type=checkbox],input[type=radio]')
    ) {
      kind = 'filter'
      url = form?.action || location.href
    } else continue
    const r = e.getBoundingClientRect(),
      x = Math.round(r.x + scrollX),
      y = Math.round(r.y + scrollY)
    if (r.right < 0 || r.left > innerWidth || y < 0) continue
    const container = e.closest('li,article,tr,[class*=product-card],.card')
    const hint = clean(container?.innerText)
    const meta = hint !== title && hint.length <= 190 ? hint : ''
    const item = e.closest('li,tr,article') || e
    const group = item.parentElement
    const product = !!e.closest(
      'article,[class*="product-card"],[class*="product_pod"],[itemtype*="Product"]',
    )
    const movable =
      !product &&
      !!group &&
      group.firstElementChild !== item &&
      ['UL', 'OL', 'TBODY', 'NAV', 'DIV', 'SECTION', 'MAIN'].includes(group.tagName) &&
      ['LI', 'TR', 'ARTICLE', 'A'].includes(item.tagName) &&
      (item.tagName !== 'A' || [...group.children].every((x) => x.tagName === 'A'))
    const renameable =
      !product &&
      e.matches('a,summary') &&
      !e.children.length &&
      e.innerText.length <= 35 &&
      !/\d/.test(e.innerText)
    controls.push({
      n,
      kind,
      name: title,
      url,
      options,
      y,
      x,
      meta,
      group: movable,
      renameable,
      expandable: e.matches('summary') && !e.parentElement.open,
      visible:
        r.top >= 0 &&
        r.bottom <= innerHeight &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      font: Number.parseFloat(getComputedStyle(e).fontSize) || 0,
      width: Math.round(r.width),
      height: Math.round(r.height),
    })
  }
  return {
    title: document.title,
    heading,
    text: text.slice(0, 55000),
    controls: controls.slice(0, 850),
    width: innerWidth,
    height: innerHeight,
    overflow: document.documentElement.scrollWidth - innerWidth,
    scroll: scrollY,
  }
}
export async function inspect(s) {
  s.signal.throwIfAborted()
  const info = await s.page.evaluate(describeDocument)
  if (
    !info.text ||
    /just a moment|verify you are human|captcha challenge|access denied|checking your browser/i.test(
      info.title + ' ' + info.text.slice(0, 180),
    )
  )
    throw Error('The website needs verification or exposes no readable public content.')
  const seen = new Map()
  info.controls = info.controls.filter((c) => {
    if (!permitted(c.name) || redact(c.name) !== tidy(c.name)) return false
    c.options = c.options.filter((o) => permitted(o) && redact(o) === tidy(o))
    try {
      if (c.url) checkUrl(c.url, s.origin)
    } catch {
      return false
    }
    const key = keyOf([c.kind, tidy(c.name), c.url].join('|'))
    const index = seen.get(key) || 0
    seen.set(key, index + 1)
    c.key = key + '-' + index
    c.name = redact(c.name)
    c.meta = redact(c.meta)
    return true
  })
  info.url = s.page.url()
  return info
}
const selector = 'a[href],summary,input,select,button[aria-expanded],button[aria-controls]'
export const find = (s, c) => s.page.locator(selector).nth(c.n)
export function resolveControl(info, step) {
  const c = info.controls.find((c) => c.key === step.key)
  if (
    !c ||
    c.name !== step.name ||
    c.kind !== step.kind ||
    (step.url != null && c.url !== step.url)
  )
    throw Error('The verified control changed or disappeared: ' + step.name)
  if (
    info.controls.filter((v) => v.kind === c.kind && v.name === c.name && v.url === c.url).length >
      1 &&
    c.kind !== 'link'
  )
    throw Error('Control is ambiguous.')
  return c
}
export async function act(s, c, value = '', onScroll = async () => {}) {
  const { page, signal } = s
  const node = find(s, c)
  await node.evaluate((e) => {
    if (e.matches('a')) e.removeAttribute('target')
  })
  for (let i = 0; i < 21; i++) {
    signal.throwIfAborted()
    const pos = await node.evaluate((e) => {
      const r = e.getBoundingClientRect()
      const x = r.x + r.width / 2,
        y = r.y + r.height / 2
      return {
        x,
        y,
        hit: e.contains(document.elementFromPoint(x, y)),
        dir: y < 0 ? -1 : y >= innerHeight ? 1 : 0,
        scrollY,
      }
    })
    if (pos.hit) break
    if (i === 20 || !pos.dir) throw Error('Control obscured or outside the reachable viewport.')
    const moved = await page.evaluate((d) => {
      const y = scrollY
      scrollBy({ top: d * Math.min(620, innerHeight * 0.75), behavior: 'instant' })
      return scrollY !== y
    }, pos.dir)
    if (!moved) throw Error('Cannot reach this control by scrolling.')
    await onScroll(pos.dir)
  }
  const before = await node.evaluate((e) => ({
    href: e.href,
    disabled: e.disabled,
    tag: e.tagName,
    name:
      e.getAttribute('aria-label') ||
      e.getAttribute('title') ||
      (e.tagName === 'SELECT' && e.labels?.[0]?.innerText) ||
      e.innerText ||
      e.labels?.[0]?.innerText ||
      e.placeholder ||
      e.name ||
      e.querySelector('img')?.alt,
  }))
  if (
    before.disabled ||
    redact(before.name) !== c.name ||
    (c.kind === 'link' && before.href !== c.url)
  )
    throw Error('Control changed before the action.')
  if (c.url) checkUrl(c.url, s.origin)
  if (c.kind === 'search') {
    if (
      !tidy(value) ||
      value.length > 120 ||
      !permitted(value) ||
      /@|https?:|[\u0000-\u001f]/i.test(value)
    )
      throw Error('Only public search terms are allowed.')
    await node.fill(value)
    await node.press('Enter', { timeout: 15000 })
  } else if (c.kind === 'select') {
    if (!c.options.includes(value)) throw Error('Invalid filter option.')
    await node.selectOption({ label: value })
  } else if (['link', 'expand', 'filter'].includes(c.kind)) await node.click({ timeout: 15000 })
  else throw Error('Unsupported action.')
  await settle(s)
}

export async function modify(s, info, op) {
  const c = resolveControl(info, op)
  const node = find(s, c)
  const result = await node.evaluate((el, { type, label }) => {
    const rect = el.getBoundingClientRect()
    const item = el.closest('li,tr,article') || el
    const group = item.parentElement
    const style = (e, k, v) => e.style.setProperty(k, v, 'important')
    if (type === 'raise') {
      if (
        !group ||
        group.firstElementChild === item ||
        !['UL', 'OL', 'TBODY', 'NAV', 'DIV', 'SECTION', 'MAIN'].includes(group.tagName) ||
        !['LI', 'TR', 'ARTICLE', 'A'].includes(item.tagName)
      )
        return false
      if (item.tagName === 'A' && ![...group.children].every((x) => x.tagName === 'A')) return false
      group.prepend(item)
    } else if (type === 'emphasize') {
      style(el, 'outline', '3px solid #1866d9')
      style(el, 'outline-offset', '2px')
      style(el, 'font-weight', '700')
    } else if (type === 'enlarge') {
      style(el, 'font-size', Math.max(18, parseFloat(getComputedStyle(el).fontSize) + 2) + 'px')
      style(el, 'line-height', '1.55')
    } else if (type === 'spacing') {
      style(item, 'margin-block', '9px')
      style(el, 'line-height', '1.7')
    } else if (type === 'expand') {
      if (!el.matches('summary') || el.parentElement.open) return false
      el.parentElement.open = true
    } else if (type === 'clarify') {
      if (
        !el.matches('a,summary') ||
        el.children.length ||
        el.innerText.length > 35 ||
        !label ||
        /\d/.test(label)
      )
        return false
      el.textContent = label
    } else return false
    return {
      beforeY: Math.round(rect.y + scrollY),
      afterY: Math.round(el.getBoundingClientRect().y + scrollY),
      href: el.href,
    }
  }, op)
  if (!result) throw Error('Change cannot be applied to this existing element: ' + c.name)
  if (c.kind === 'link' && result.href !== c.url) throw Error('Link changed unexpectedly.')
  return result
}
