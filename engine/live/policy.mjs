import { publicUrl, readPublic } from '../projects/web/fetch.mjs'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'

const write =
  /(?:^|[\s/?&=._-])(vote|accept|join|removeitem|addtocart|unsubscribe|like|redeem|logout|login|log.in|logout|log.out|sign.in|sign.up|signin|signup|register|admin|auth|account|profile|password|oauth|subscribe|unsubscribe|checkout|basket|cart|buy|add.to|order|payment|pay|purchase|donate|wishlist|remove|delete|destroy|update|save|create|insert|cancel|confirm|activate|reset|send|upload|share|comment|submit|follow|favorite|invite|download|token|secret|signature|session|api.key)(?:$|[\s/?&=._-])/i
const unsafeText =
  /登录|注册|付款|支付|购物车|下单|删除|提交|收藏|订阅|加入购|下载|发送|购买|确认订单|立即买/
export const permitted = (text) => !write.test(text) && !unsafeText.test(text)
export const tidy = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
export const redact = (s) =>
  tidy(s)
    .replace(/\b[\w.+-]+@[\w.-]+\.\w+\b/g, '[email]')
    .replace(/[a-z0-9_-]{48,}/gi, '[redacted]')
export function checkUrl(raw, origin, asset = false) {
  const url = publicUrl(String(raw))
  const decoded = decodeURIComponent(url.pathname + url.search + url.hash).replace(/\+/g, ' ')
  if (
    redact(decoded) !== tidy(decoded) ||
    !permitted(decoded) ||
    /%[0-9a-f]{2}/i.test(decoded) ||
    [...url.searchParams.keys()].some((k) =>
      /pass|secret|cookie|code$|token|key$|auth|session|sid$|email|action|callback|redirect/i.test(
        k,
      ),
    )
  )
    throw Error('This URL is outside the public read-only scope.')
  if (origin && !asset && url.origin !== origin)
    throw Error('Navigation left the selected website.')
  if (url.protocol !== 'https:' && origin?.startsWith('https:')) throw Error('HTTPS required.')
  return url
}
export async function resolveStart(raw, signal) {
  const url = checkUrl(raw)
  const result = await readPublic(url.href, 3500000, 4, { signal, check: (u) => checkUrl(u) })
  if (result.type !== 'text/html') throw Error('Choose a public HTML page.')
  const canonical = new URL(result.url)
  if (url.hash) canonical.hash = url.hash
  return canonical.href
}
export async function openBrowser() {
  const installed =
    existsSync('/Applications/Google Chrome.app') || existsSync('/usr/bin/google-chrome')
  return chromium.launch({
    channel: installed ? 'chrome' : undefined,
    headless: true,
    chromiumSandbox: process.platform !== 'linux' || process.getuid?.() !== 0,
    args: [
      '--disable-background-networking',
      '--disable-quic',
      '--disable-features=Prerender2',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
    ],
  })
}
export const viewports = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
}
export async function visitor(env, device) {
  const { browser, start, signal, cache } = env
  signal.throwIfAborted()
  const origin = new URL(start).origin
  const context = await browser.newContext({
    viewport: viewports[device],
    acceptDownloads: false,
    serviceWorkers: 'block',
    locale: 'en-US',
    reducedMotion: 'reduce',
    permissions: [],
    hasTouch: device === 'mobile',
    isMobile: device === 'mobile',
  })
  const page = await context.newPage()
  const state = {
    context,
    page,
    device,
    denied: 0,
    network: '',
    origin,
    signal,
    original: new Map(),
    start,
  }
  let requests = 0
  page.setDefaultTimeout(6000)
  context.on('page', (p) => {
    if (p !== page) void p.close().catch(() => {})
  })
  page.on('dialog', (d) => void d.dismiss().catch(() => {}))
  await context.routeWebSocket('**/*', (ws) => ws.close())
  await context.route('**/*', async (route) => {
    const req = route.request(),
      type = req.resourceType()
    const document = type === 'document'
    const asset = ['stylesheet', 'image', 'font', 'script'].includes(type)
    const query = ['fetch', 'xhr'].includes(type)
    try {
      if (
        signal.aborted ||
        req.method() !== 'GET' ||
        (!document && !asset && !query) ||
        ++requests > 230
      )
        throw Error('Request blocked')
      if (req.frame() !== page.mainFrame()) throw Error('Frame blocked')
      const url = checkUrl(req.url(), origin, asset)
      if (query && !/(?:search|filter|query|catalog|products|suggest|\.json$)/i.test(url.pathname))
        throw Error('Unknown data request')
      if (asset && /analytics|doubleclick|googletag|pixel|tracker|\.gif\?|beacon/i.test(url.href))
        throw Error('Tracking resource')
      const load = () =>
        readPublic(url.href, document ? 3500000 : 2000000, 3, {
          signal,
          check: (u) => checkUrl(u, origin, asset),
        })
      let res
      if (asset && cache.size < 300) {
        if (!cache.has(url.href))
          cache.set(
            url.href,
            load().catch((e) => {
              cache.delete(url.href)
              throw e
            }),
          )
        res = await cache.get(url.href)
      } else res = await load()
      if (document && !['text/html', 'application/xhtml+xml'].includes(res.type))
        throw Error('Expected a public HTML page')
      if (document && new URL(res.url).pathname !== url.pathname) {
        if (new URL(res.url).pathname.replace(/\/$/, '') !== url.pathname.replace(/\/$/, ''))
          throw Error('Open the final page URL directly.')
      }
      const headers = {
        'content-type': res.mime || 'application/octet-stream',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      }
      if (document)
        headers['content-security-policy'] =
          "object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'self'; form-action 'self'; connect-src 'self'; media-src 'none'"
      if (asset) headers['access-control-allow-origin'] = '*'
      await route.fulfill({ status: 200, headers, body: res.body })
    } catch (e) {
      if (document) state.network = e.message
      if (!asset) state.denied++
      await route.abort('blockedbyclient').catch(() => {})
    }
  })
  return state
}
