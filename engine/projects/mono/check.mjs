import assert from 'node:assert/strict'
export const scenarios = {
  guest: 'Guest checkout',
  returning: 'Returning customer',
  coupon: 'Apply MONO10',
  badCoupon: 'Reject invalid promo',
  badZip: 'Block invalid ZIP',
  duplicate: 'Prevent duplicate order',
  mobile: 'Mobile checkout · 360 px',
  edit: 'Change saved address',
}
export async function exercise(browser, origin, design, id, proof, frames, progress) {
  const mobile = id === 'mobile',
    known = ['returning', 'edit'].includes(id)
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 760 } : { width: 880, height: 760 },
  })
  page.setDefaultTimeout(3200)
  const trail = []
  async function capture() {
    if (frames)
      await page.screenshot({
        path: frames + '-' + trail.length + '.jpg',
        type: 'jpeg',
        quality: 82,
        fullPage: true,
      })
    if (frames) progress?.({ id, step: trail.length, action: trail.at(-1) || 'Start' })
  }
  const el = (s) => page.locator(s)
  async function click(s) {
    const label = await el(s).innerText()
    await el(s).click()
    trail.push(label)
    await capture()
  }
  async function field(key, value) {
    const input = el('input[name=' + key + ']')
    if ((await input.isVisible()) && (await input.inputValue()) !== value) {
      await input.fill(value)
      trail.push('Fill ' + key)
      await capture()
    }
  }
  const readOrders = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('orders') || '[]'))
  let pass = false,
    issue,
    orders = []
  try {
    const url = new URL('/mono/index.html', origin)
    if (design) url.searchParams.set('design', JSON.stringify(design))
    url.searchParams.set('user', known ? 'returning' : 'guest')
    await page.goto(url.href)
    await el('body[data-ready=yes]').waitFor()
    await capture()
    const street = id === 'edit' ? '9 Lake St' : '123 Market St'
    let applied = false,
      edited = false
    for (let turn = 0; turn < 7; turn++) {
      if (mobile)
        assert(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'Mobile content overflows',
        )
      if (await el('#done').isVisible()) break
      if (id === 'edit' && !edited && (await el('#edit').isVisible())) {
        await click('#edit')
        continue
      }
      if (
        known &&
        !edited &&
        (await el('#saved').isVisible()) &&
        (await el('[name=street]').inputValue()) === ''
      )
        await click('#saved')
      if (!known || id === 'edit') {
        await field('email', 'alex@example.com')
        await field('first', 'Alex')
        await field('last', 'Chen')
        await field('full', 'Alex Chen')
        if ((await el('[name=street]').isVisible()) && id === 'edit') edited = true
        await field('street', street)
        await field('city', 'San Francisco')
        await field('zip', id === 'badZip' ? '12' : '94103')
      }
      if (['coupon', 'badCoupon'].includes(id) && !applied && (await el('#payment').isVisible())) {
        if (await el('#reveal').isVisible()) await click('#reveal')
        if (!(await el('[name=promo]').isVisible())) {
          // Continue only in this simulated store to inspect the actual order ledger.
          if (id === 'coupon') await click('#submit')
          break
        }
        await field('promo', id === 'coupon' ? 'MONO10' : 'NOPE')
        await click('#apply')
        applied = true
        if (id === 'badCoupon') {
          assert.match(await el('#notice').innerText(), /Invalid promo/)
          assert.match(await el('#submit').innerText(), /149\.00/)
          await click('#submit')
          break
        }
      }
      if (id === 'duplicate' && (await el('#payment').isVisible())) {
        await el('#submit').evaluate((button) => {
          button.click()
          button.click()
        })
        trail.push('Submit twice')
        break
      }
      await click('#submit')
      if (id === 'badZip' && (await el('#error').isVisible())) break
    }
    orders = await readOrders()
    if (id === 'badZip' || id === 'badCoupon') {
      if (id === 'badZip') assert.match(await el('#error').innerText(), /ZIP/)
      if (id === 'badCoupon') assert(applied, 'No promo input available to test an invalid code.')
      assert.equal(orders.length, 0)
    } else {
      assert.equal(orders.length, 1, 'Expected exactly one order')
      if (id === 'coupon') {
        assert.equal(
          orders[0].cents,
          13410,
          (applied ? 'Incorrect discount.' : 'Promo field missing.') +
            ' MONO10 requires $134.10. The simulated order recorded $' +
            (orders[0].cents / 100).toFixed(2) +
            '.',
        )
        assert(applied, 'Promo code was not applied')
      }
      assert.deepEqual(orders[0], {
        email: 'alex@example.com',
        street,
        name: 'Alex Chen',
        city: 'San Francisco',
        zip: '94103',
        cents: id === 'coupon' ? 13410 : 14900,
      })
      assert(await el('#done').isVisible(), 'Confirmation missing')
      assert(
        (await el('#receipt').innerText()).includes(id === 'coupon' ? '$134.10' : '$149.00'),
        'Receipt amount mismatch',
      )
    }
    pass = true
  } catch (error) {
    issue = error.message.slice(0, 240)
  } finally {
    if (proof)
      await page
        .screenshot({ path: proof, type: 'jpeg', quality: 76, fullPage: true })
        .catch(() => {})
    await page.close()
  }
  return {
    id,
    pass,
    actions: trail.length,
    trail,
    issue,
    orders: orders.length,
    cents: orders[0]?.cents,
    expectedCents: id === 'coupon' ? 13410 : undefined,
  }
}
