import assert from 'node:assert/strict'
import { orderFor, catalog } from './ledger.mjs'
export const scenarios = {
  target: 'Buy 158 cm',
  repeat: 'Returning · 160 cm',
  standard: 'Buy 154 cm',
  switchSize: 'Change size before adding',
  pair: 'Two boards · 158 cm',
  invalid: 'Reject invalid ZIP',
  mobile: 'Mobile checkout · 390 px',
  duplicate: 'Prevent duplicate order',
}
export async function exercise(browser, origin, design, id, proof, frames, progress) {
  const size = id === 'standard' ? '154cm' : id === 'repeat' ? '160cm' : '158cm'
  const variant = catalog.variants.find((v) => v.size === size),
    qty = id === 'pair' ? 2 : 1
  const expectedCents = Number(variant.price.amount) * qty * 100
  const page = await browser.newPage({
    viewport: id === 'mobile' ? { width: 390, height: 844 } : { width: 880, height: 690 },
  })
  page.setDefaultTimeout(4800)
  const trail = []
  let issue, order
  const el = (s) => page.locator(s)
  const photo = (path) =>
    page.screenshot({ path, type: 'jpeg', quality: 84, fullPage: true, animations: 'disabled' })
  async function capture() {
    if (id === 'mobile')
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Mobile overflow',
      )
    if (!frames) return
    await photo(frames + '-' + trail.length + '.jpg')
    progress({ id, step: trail.length, action: trail.at(-1) || 'Start' })
  }
  async function click(selector, label) {
    await el(selector).click()
    trail.push(label)
    await capture()
  }
  async function pick(value) {
    if (await el('#sizes').isVisible()) await click('#sizes', 'Open sizes')
    if (await el('[data-size="' + value + '"]').isVisible())
      await click('[data-size="' + value + '"]', 'Choose ' + value)
  }
  try {
    const url = new URL('/snow.html', origin)
    if (design) url.searchParams.set('design', JSON.stringify(design))
    if (id === 'repeat') url.searchParams.set('user', 'returning')
    await page.goto(url.href)
    await el('#buy').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await capture()
    if (id === 'switchSize') await pick('160cm')
    if (size !== '154cm') await pick(size)
    if (qty === 2) await click('#plus', 'Add a second board')
    const buy = (await el('#buy').innerText()).split(' ·')[0]
    await click('#buy', buy)
    if (await el('#view').isVisible()) await click('#view', 'View cart')
    if (await el('#checkout').isVisible()) await click('#checkout', 'Checkout')
    await el('input[name=name]').waitFor()
    const cartSize = await el('#size').innerText()
    const cartAmount = await el('#total').innerText()
    for (const [key, val] of Object.entries({
      name: 'Alex Chen',
      street: '123 Market St',
      zip: id === 'invalid' ? '12' : '94103',
    })) {
      const input = el('input[name=' + key + ']')
      if ((await input.inputValue()) !== val) {
        await input.fill(val)
        trail.push('Fill ' + key)
        await capture()
      }
    }
    if (id === 'invalid') {
      await click('#submit', 'Try invalid address')
      assert.match(await el('[role=alert]').innerText(), /ZIP/)
      assert.equal(await el('#receipt').count(), 0)
    } else {
      if ((await el('#submit').innerText()).includes('Review'))
        await click('#submit', 'Review order')
      const submit = (await el('#confirm').isVisible()) ? el('#confirm') : el('#submit')
      const posted = page.waitForResponse((r) => r.url() === origin + '/api/hydrogen/order')
      let requests = 0
      page.on('request', (req) => {
        if (req.url() === origin + '/api/hydrogen/order') requests++
      })
      if (id === 'duplicate')
        await submit.evaluate((b) => {
          b.click()
          b.click()
        })
      else await submit.click()
      trail.push(id === 'duplicate' ? 'Submit twice' : 'Place test order')
      const response = await posted
      assert(response.ok(), 'Order not accepted')
      const { orderId } = await response.json()
      order = orderFor(orderId)
      await el('#receipt').waitFor()
      await capture()
      assert(order, 'Missing order')
      assert.equal(requests, 1, 'Repeated submission')
      if (
        order.merchandiseId !== variant.id ||
        order.size !== size ||
        order.cents !== expectedCents ||
        cartSize !== size
      ) {
        throw Error(
          'Requested ' +
            size +
            ' at $' +
            expectedCents / 100 +
            '. The test order contains ' +
            order.size +
            ' at $' +
            order.cents / 100 +
            '.',
        )
      }
      assert.equal(order.qty, qty)
      const expectedAmount = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(expectedCents / 100)
      assert.equal(cartAmount, expectedAmount)
      assert(
        (await el('#receipt').innerText()).includes(size + ' · ' + expectedAmount),
        'Receipt mismatch',
      )
    }
  } catch (e) {
    issue = e.message.split('\n')[0].slice(0, 195)
  } finally {
    try {
      await photo(proof)
    } finally {
      await page.close()
    }
  }
  return {
    id,
    pass: !issue,
    issue,
    trail,
    actions: trail.length,
    expectedSize: size,
    expectedCents,
    size: order?.size,
    cents: order?.cents,
    merchandiseId: order?.merchandiseId,
    qty: order?.qty,
    orders: order ? 1 : 0,
  }
}
