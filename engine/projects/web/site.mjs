import { load } from 'cheerio'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { readPublic } from './fetch.mjs'
const folder = (id) => '.data/sites/' + id
export function readSite(id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('Invalid snapshot')
  return JSON.parse(readFileSync(folder(id) + '/site.json'))
}
export const escapeHtml = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const css = (s) =>
  s
    .replace(/@import\s+[^;]+;/gi, '')
    .replace(/url\([^)]*\)/gi, 'none')
    .replaceAll('<', '\\3c ')
function absolute(href, url) {
  try {
    const x = new URL(href, url)
    if (
      ['http:', 'https:'].includes(x.protocol) &&
      !x.username &&
      !x.password &&
      x.href.length <= 2048
    )
      return x.href
  } catch {}
}
export async function snapshot(raw, origin) {
  const { url, body, type } = await readPublic(raw)
  if (type !== 'text/html') throw Error('Please choose an HTML page.')
  const id = randomUUID()
  const $ = load(body.toString())
  const title = $('title').first().text().trim().slice(0, 120)
  $(
    'script,template,noscript,base,meta,iframe,svg,math,object,embed,video,audio,source,canvas,textarea,input[type=hidden],frame,frameset,portal',
  ).remove()
  const links = [],
    byUrl = new Map()
  const styles = $('link[rel="stylesheet"]')
    .slice(0, 6)
    .toArray()
    .map((e) => absolute($(e).attr('href'), url))
  $('link').remove()
  const pics = $('img[src]')
    .slice(0, 8)
    .toArray()
    .map((e) => [e, absolute($(e).attr('src'), url)])
  $('style').each((_, e) => $(e).text(css($(e).text())))
  $('*').each((_, e) => {
    const a = $(e),
      href = a.attr('href')
    for (const name of Object.keys(e.attribs))
      if (
        !/^(class|id|lang|dir|style|width|height|alt|title|role|type|hidden|placeholder|colspan|rowspan|aria-label)$/.test(
          name,
        )
      )
        a.removeAttr(name)
    if (a.attr('style')) a.attr('style', css(a.attr('style')))
    if (a.is('input,button,select')) a.attr('disabled', 'disabled')
    if (e.name !== 'a' || !href || href.startsWith('#')) return
    const dest = absolute(href, url)
    const name = a.text().trim().replace(/\s+/g, ' ')
    if (!dest || dest === url || !name || name.length > 85 || links.length >= 600) return
    if (!byUrl.has(dest)) {
      const link = { id: 'L' + links.length, url: dest, name }
      links.push(link)
      byUrl.set(dest, link)
    }
    const link = byUrl.get(dest)
    a.attr('data-dw', link.id).attr('href', '/destination/' + id + '/' + link.id)
  })
  await Promise.all([
    ...styles.map(async (s, i) => {
      if (!s) return
      try {
        const r = await readPublic(s, 950000)
        if (r.type === 'text/css') styles[i] = css(r.body.toString())
        else styles[i] = ''
      } catch {
        styles[i] = ''
      }
    }),
    ...pics.map(async ([e, s]) => {
      if (!s) return
      try {
        const r = await readPublic(s, 300000)
        if (/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(r.type))
          $(e).attr('src', 'data:' + r.type + ';base64,' + r.body.toString('base64'))
      } catch {}
    }),
  ])
  $('head').prepend(
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      styles.join('\n') +
      '\n*{animation:none!important;transition:none!important;scroll-behavior:auto!important}</style>',
  )
  $('body').prepend('<!--darwin-' + id + '-->')
  mkdirSync(folder(id), { recursive: true })
  writeFileSync(folder(id) + '/page.html', $.html())
  const site = { id, url, title, links }
  const save = () => writeFileSync(folder(id) + '/site.json', JSON.stringify(site))
  save()
  const installed =
    existsSync('/Applications/Google Chrome.app') || existsSync('/usr/bin/google-chrome')
  const browser = await chromium.launch({ channel: installed ? 'chrome' : undefined })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    await page.goto(origin + '/site/' + id)
    const positions = await page.locator('a[data-dw]').evaluateAll((anchors) =>
      anchors.flatMap((a) => {
        const rect = a.getBoundingClientRect()
        if (
          !a.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ||
          rect.width < 2 ||
          rect.height < 2 ||
          rect.x < 0 ||
          rect.right > innerWidth ||
          rect.y < 0
        )
          return []
        window.scrollTo(0, Math.max(0, rect.y + scrollY - 350))
        const r = a.getBoundingClientRect()
        const visible = a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        const y = Math.round(r.y + scrollY)
        window.scrollTo(0, 0)
        return visible
          ? [{ id: a.dataset.dw, name: a.innerText.trim().replace(/\s+/g, ' '), y }]
          : []
      }),
    )
    site.links = links
      .flatMap((link) => {
        const hit = positions.filter((p) => p.id === link.id && p.name).sort((a, b) => a.y - b.y)[0]
        return hit ? [{ ...link, ...hit }] : []
      })
      .sort((a, b) => b.y - a.y)
    if (!site.links.length)
      throw Error('No visible text links. Try a public page that works without JavaScript.')
    save()
    return site
  } finally {
    await browser.close()
  }
}
export function siteHTML(site, nav) {
  return readFileSync(folder(site.id) + '/page.html', 'utf8').replace(
    '<!--darwin-' + site.id + '-->',
    () => nav,
  )
}
export function receipt(site, id) {
  const target = site.links.find((l) => l.id === id)
  if (!target) throw Error('Missing target')
  return (
    '<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#f4f7fa;color:#12213b;display:grid;place-items:center;font:22px system-ui;min-height:100vh}main{width:72%;background:white;border:1px solid #dae0ed;border-radius:16px;padding:48px;overflow-wrap:anywhere}b{color:#148149}p{color:#405171}small{color:#647188}</style><main><b>✓ &nbsp; Link matched</b><h1>' +
    escapeHtml(target.name) +
    '</h1><p>' +
    escapeHtml(target.url) +
    '</p><small>Darwin · Local destination check · No external visit</small></main>'
  )
}
