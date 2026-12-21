import { load } from 'cheerio'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const url = 'https://hydrogen.shop/products/v2-snowboard'
async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(18000) })
  assert.ok(response.ok, 'Store HTTP ' + response.status)
  return load(await response.text())
}
const $ = await read(url)
const product = $('script[type="application/ld+json"]')
  .toArray()
  .map((el) => JSON.parse($(el).text()))
  .find((t) => t['@type'] === 'Product')
const variants = []
for (const size of ['154cm', '158cm', '160cm']) {
  const offer = product.offers.find((o) => {
    const u = new URL(o.url)
    return (
      u.searchParams.get('Size') === size &&
      u.searchParams.get('Color') === 'Turquoise' &&
      u.searchParams.get('Binding mount') === 'Nested' &&
      u.searchParams.get('Material') === 'Carbon-fiber'
    )
  })
  assert.ok(offer && offer.url.startsWith(url + '?') && offer.priceCurrency === 'USD')
  const page = await read(offer.url)
  const id = JSON.parse(page('input[name=cartFormInput]').attr('value')).inputs.lines[0]
    .merchandiseId
  assert.match(id, /^gid:\/\/shopify\/ProductVariant\/\d+$/)
  variants.push({
    id,
    size,
    availableForSale: offer.availability.endsWith('/InStock'),
    price: { amount: String(offer.price), currencyCode: offer.priceCurrency },
    url: offer.url,
  })
}
assert.equal(new Set(variants.map((v) => v.id)).size, 3)
const images = []
for (const n of [0, 2]) {
  const u = new URL($('img').eq(n).attr('src'))
  assert.equal(u.origin, 'https://cdn.shopify.com')
  u.searchParams.set('width', '750')
  u.searchParams.set('height', '940')
  const pic = await fetch(u, {
    headers: { Accept: 'image/jpeg' },
    signal: AbortSignal.timeout(18000),
  })
  assert.ok(pic.ok && pic.headers.get('content-type').startsWith('image/jpeg'))
  const file = n ? 'board.jpg' : 'rider.jpg'
  writeFileSync('public/hydrogen/' + file, Buffer.from(await pic.arrayBuffer()))
  images.push({ file, source: u.href })
}
const catalog = { name: product.name, url, recordedAt: new Date().toISOString(), variants, images }
writeFileSync('public/hydrogen/catalog.json', JSON.stringify(catalog, null, 2) + '\n')
console.log(catalog)
