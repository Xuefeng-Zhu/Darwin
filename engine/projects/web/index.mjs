import { ask } from '../../nexus.mjs'
import { escapeHtml } from './site.mjs'

const colors = { ocean: '#155bbb', ink: '#16233e', teal: '#00695a', violet: '#5842af' }
const layouts = { A: 'bar', B: 'menu', C: 'dock' }
export function navigation(site, design, local = true) {
  if (!design?.layout) return ''
  const { layout, tone, links } = design
  if (
    !Object.values(layouts).includes(layout) ||
    !Object.hasOwn(colors, tone) ||
    !Array.isArray(links) ||
    links.length > 4
  )
    throw Error('Invalid navigation')
  const menu = layout === 'menu',
    dock = layout === 'dock'
  const buttons = links
    .map((id) => {
      const link = site.links.find((l) => l.id === id)
      if (!link) throw Error('Missing link')
      return (
        '<a ' +
        (local ? 'data-shortcut="' + id + '" ' : '') +
        'href="' +
        escapeHtml(local ? '/destination/' + site.id + '/' + id : link.url) +
        '" style="all:initial;cursor:pointer;font:600 16px/1.3 system-ui;color:' +
        colors[tone] +
        ';padding:10px 18px;background:white;border-radius:7px;text-align:center;overflow-wrap:anywhere">' +
        escapeHtml(link.name) +
        ' ↗</a>'
      )
    })
    .join('\n')
  const content =
    '<div style="display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap">' +
    (menu
      ? ''
      : '<strong style="font:600 15px system-ui;color:white;margin:0 10px">Quick links</strong>') +
    buttons +
    '</div>'
  return (
    '<nav aria-label="Quick links" style="all:initial;display:block;position:' +
    (dock
      ? 'fixed;bottom:20px;left:5%;width:90%;border-radius:15px;box-shadow:0 4px 20px #0003'
      : 'relative') +
    ';box-sizing:border-box;z-index:100000;background:' +
    colors[tone] +
    ';padding:14px;color:#fff;font:600 17px system-ui;text-align:center">' +
    (menu
      ? '<details><summary style="cursor:pointer;color:white;padding:6px">Quick links</summary>' +
        content +
        '</details>'
      : content) +
    '</nav>'
  )
}
async function exercise(site, browser, origin, design, id, proof, frames) {
  const mobile = id === 'mobile',
    trail = []
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
  })
  page.setDefaultTimeout(7000)
  const shot = (path) => page.screenshot({ path, type: 'jpeg', quality: 84 })
  const frame = () => shot(frames + '-' + trail.length + '.jpg')
  const result = { id, trail, pass: false }
  try {
    await page.goto(
      origin + '/site/' + site.id + '?design=' + encodeURIComponent(JSON.stringify(design)),
    )
    const added = page.locator('a[data-shortcut]')
    if (mobile || id === 'integrity') {
      if (design?.layout === 'menu')
        await page.locator('nav[aria-label="Quick links"] summary').first().click()
      const actual = await added.evaluateAll((links) =>
        links.map((a) => {
          const b = a.getBoundingClientRect()
          return {
            href: a.pathname,
            id: a.dataset.shortcut,
            fits:
              b.width > 0 &&
              b.left >= 0 &&
              b.right <= innerWidth &&
              b.top >= 0 &&
              b.bottom <= innerHeight &&
              a.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)),
          }
        }),
      )
      const original = await page
        .locator('[data-dw]')
        .evaluateAll((links) => links.map((a) => a.pathname))
      const dest = (l) => '/destination/' + site.id + '/' + l
      result.pass =
        actual.length === (design?.links?.length || 0) &&
        (mobile
          ? actual.every((l) => l.fits) &&
            (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
          : site.links.every((l) => original.includes(dest(l.id))) &&
            actual.every((l) => l.href === dest(l.id)))
      if (!result.pass)
        result.issue = mobile ? 'Horizontal overflow or hidden shortcut.' : 'Link mismatch.'
      trail.push(mobile ? 'Check layout at 390 px' : 'Verify captured link paths')
    } else {
      const link = site.links.find((l) => l.id === id)
      result.destination = link.url
      const visible = () =>
        page.evaluate((id) => {
          const el = [
            ...document.querySelectorAll('a[data-shortcut="' + id + '"],a[data-dw="' + id + '"]'),
          ].find((a) => {
            const b = a.getBoundingClientRect()
            return (
              b.width &&
              b.height &&
              b.top >= 0 &&
              b.bottom <= innerHeight &&
              a.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
            )
          })
          if (!el) return null
          const b = el.getBoundingClientRect()
          return [b.x + b.width / 2, b.y + b.height / 2]
        }, id)
      await frame()
      let point = await visible()
      if (!point && design?.layout === 'menu' && design.links.includes(id)) {
        await page.locator('nav[aria-label="Quick links"] summary').first().click()
        trail.push('Open quick links')
        await frame()
        point = await visible()
      }
      while (!point && trail.length < 20) {
        const moved = await page.evaluate(() => {
          const y = scrollY
          window.scrollBy(0, 640)
          return y !== scrollY
        })
        if (!moved) break
        trail.push('Scroll down')
        await frame()
        point = await visible()
      }
      if (!point) throw Error('Target not reachable within 20 scrolls.')
      await page.mouse.click(...point)
      trail.push('Open ' + link.name)
      await page.waitForURL(origin + '/destination/' + site.id + '/' + id)
      result.pass = (await page.locator('main p').textContent()) === link.url
      await frame()
    }
  } catch (e) {
    if (e.name === 'TimeoutError') result.timedOut = true
    result.issue = e.message.split('\n')[0].slice(0, 140)
  } finally {
    try {
      await shot(proof)
    } finally {
      await page.close()
    }
  }
  return { ...result, actions: trail.length }
}
export function webProject(site, paths) {
  const targets = paths.map((id) => site.links.find((l) => l.id === id))
  if (
    !paths.length ||
    paths.length > 4 ||
    new Set(paths).size !== paths.length ||
    targets.some((l) => !l)
  )
    throw Error('Select one to four valid links.')
  const presets = {
    A: { layout: 'bar', tone: 'ocean', links: paths.slice(0, 2) },
    B: { layout: 'menu', tone: 'ink', links: paths },
    C: { layout: 'dock', tone: 'teal', links: paths.slice(0, 1) },
  }
  async function propose(id, goal, facts) {
    const limit = id === 'A' ? Math.min(paths.length, 2) : id === 'C' ? 1 : paths.length
    const rule = facts
      ? 'Combine the best traits of at least two tested parents. Choose bar, menu or dock using these observed costs and failures: ' +
        JSON.stringify(facts)
      : 'Use layout ' + layouts[id] + '.'
    const { content, ...meta } = await ask(
      'Optimize public website navigation. Minimize the sum of scrolls and clicks needed to reach these links in separate 1280x800 browser sessions. A scroll moves up to 640px. Target IDs, text lengths and y offsets: ' +
        JSON.stringify(targets.map((l) => [l.id, l.name.length, l.y])) +
        '. A bar exposes links on top, a menu requires opening first, a dock floats at the bottom and may cover original links. ' +
        rule +
        ' Pick exactly ' +
        limit +
        ' distinct target IDs in priority order. Respond with JSON only: {"layout":"bar|menu|dock","tone":"ink|teal|violet|ocean","links":["target IDs"],"reason":"one brief English sentence"} Pick a single value per field.',
    )
    const { layout, tone, links, reason } = JSON.parse(
      content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1),
    )
    if (
      !Object.values(layouts).includes(layout) ||
      (!facts && layout !== layouts[id]) ||
      !Object.hasOwn(colors, tone) ||
      !Array.isArray(links) ||
      links.length !== limit ||
      new Set(links).size !== limit ||
      links.some((l) => !paths.includes(l))
    )
      throw Error('Invalid navigation proposal from Nexus.')
    return { ...meta, design: { layout, tone, links }, reason: String(reason).slice(0, 300) }
  }
  return {
    id: site.id,
    title: new URL(site.url).hostname,
    sourceUrl: site.url,
    subtitle:
      'Reduce scrolls and clicks to reach ' +
      paths.length +
      ' selected ' +
      (paths.length === 1 ? 'link.' : 'links.'),
    labels: { A: 'Top bar', B: 'Menu', C: 'Bottom dock' },
    scenarios: {
      ...Object.fromEntries(targets.map((l) => [l.id, l.name])),
      integrity: 'Original links retained',
      mobile: 'Mobile layout · 390 px',
    },
    paths,
    defaultPath: paths[0],
    base: {},
    presets,
    goals: { balanced: 'Minimize total clicks and scrolls across the selected links.' },
    propose,
    evolve: (parents) => ({
      layout: parents.A ? 'bar' : parents.C ? 'dock' : 'menu',
      tone: (parents.B || Object.values(parents)[0]).design.tone,
      links: paths,
    }),
    exercise: exercise.bind(null, site),
    snippet: (design) => navigation(site, design, false),
    page: '/site/' + site.id,
    details:
      'Read-only snapshot of ' +
      site.url +
      ' · Scripts and submissions are disabled. Link checks stop at a local receipt.',
    footer:
      'Read-only snapshot · Each action is a click or a scroll of up to 640 px. No traffic is sent to the selected destinations.',
  }
}
