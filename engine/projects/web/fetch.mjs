import https from 'node:https'
import http from 'node:http'
import dns from 'node:dns/promises'
import ipaddr from 'ipaddr.js'

export function isPublic(ip) {
  if (!ipaddr.isValid(ip)) return false
  const a = ipaddr.process(ip)
  if (a.range() !== 'unicast') return false
  return a.kind() === 'ipv4' || a.match(ipaddr.parse('2000::'), 3)
}
export function publicUrl(raw) {
  let u
  try {
    u = new URL(raw)
  } catch {
    throw Error('Enter a full website address such as https://www.python.org/')
  }
  if (
    !['http:', 'https:'].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.port ||
    raw.length > 2048
  )
    throw Error('Use a public HTTP or HTTPS URL on its default port, without a login.')
  const name = u.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '')
  if (
    ipaddr.isValid(name)
      ? !isPublic(name)
      : !name.includes('.') || /(^|\.)(localhost|local|internal|home|test|invalid)$/i.test(name)
  )
    throw Error('Only public websites can be imported.')
  return u
}
// Resolve, validate and pin the socket address on each request, including redirects.
// No browser cookies, credentials, request bodies or client headers are forwarded.
export async function readPublic(raw, max = 2000000, redirects = 4, options = {}) {
  const u = publicUrl(raw)
  options.check?.(u)
  const name = u.hostname.replace(/^\[|\]$/g, '')
  const answers = await dns.lookup(name, { all: true, verbatim: false })
  if (!answers.length || answers.some((a) => !isPublic(a.address)))
    throw Error('The domain does not resolve exclusively to public addresses.')
  const pinned = answers.find((a) => a.family === 4) || answers[0]
  const transport = u.protocol === 'https:' ? https : http
  const result = await new Promise((resolve, reject) => {
    const request = transport.get(
      u,
      {
        agent: false,
        autoSelectFamily: false,
        family: pinned.family,
        lookup: (_host, _options, done) => done(null, pinned.address, pinned.family),
        headers: {
          'User-Agent': 'Darwin-Workflow-Preview/1.0 (read-only public page capture)',
          'Accept-Encoding': 'identity',
          Accept: '*/*',
        },
        signal: options.signal
          ? AbortSignal.any([options.signal, AbortSignal.timeout(11000)])
          : AbortSignal.timeout(11000),
      },
      (response) => {
        const status = response.statusCode
        if ([301, 302, 303, 307, 308].includes(status) && response.headers.location) {
          response.destroy()
          resolve({ redirect: new URL(response.headers.location, u).href })
          return
        }
        if (status !== 200) {
          response.destroy()
          reject(Error('The website returned HTTP ' + status + '. Try another public page.'))
          return
        }
        let size = 0
        const chunks = []
        response.on('data', (b) => {
          size += b.length
          if (size > max) {
            response.destroy()
            reject(Error('The page exceeds the capture size limit.'))
          } else chunks.push(b)
        })
        response.on('error', reject)
        response.on('end', () =>
          resolve({
            url: u.href,
            body: Buffer.concat(chunks),
            mime: response.headers['content-type'],
            type: response.headers['content-type']?.split(';')[0].trim().toLowerCase() || '',
          }),
        )
      },
    )
    request.on('error', reject)
  })
  if (!result.redirect) return result
  if (!redirects) throw Error('Too many redirects.')
  return readPublic(result.redirect, max, redirects - 1, options)
}
