const q = (s) => document.getElementById(s)
const form = document.querySelector('form')
const args = new URLSearchParams(location.search)
const spec = args.has('design')
  ? JSON.parse(args.get('design'))
  : await (await fetch('./checkout.json')).json()
const user = args.get('user') !== 'guest'
const profile = {
  email: 'alex@example.com',
  first: 'Alex',
  last: 'Chen',
  full: 'Alex Chen',
  street: '123 Market St',
  city: 'San Francisco',
  zip: '94103',
}
const colors = { ink: '#141415', navy: '#17274c', blue: '#1649ee' }
document.body.style.setProperty('--tone', colors[spec.tone])
const guided = spec.layout === 'guided'
q('names').innerHTML =
  spec.name === 'split'
    ? '<div class="row"><label>First name<input required name="first"></label><label>Last name<input required name="last"></label></div>'
    : '<label>Full name<input required name="full" placeholder="Alex Chen"></label>'
const fields = form.elements
function restore() {
  for (const [key, value] of Object.entries(profile)) if (fields[key]) fields[key].value = value
}
if (user) fields.email.value = profile.email
if (user && spec.address !== 'button') restore()
const instant = user && spec.address === 'card'
const pages = guided
  ? ['Contact', 'Shipping', 'Payment']
  : spec.review
    ? ['Details', 'Review']
    : ['Checkout']
let index = instant ? pages.length - 1 : 0,
  editing = false,
  discount = false,
  submitted = false
const value = (k) => fields[k]?.value.trim() || ''
const name = () => value('full') || (value('first') + ' ' + value('last')).trim()
const price = () => (discount ? '$134.10' : '$149.00')
const address = () => name() + ' · ' + value('street') + ', ' + value('city') + ' ' + value('zip')
function draw() {
  const final = index === pages.length - 1 && !editing
  const summary = final && (instant || pages.length > 1)
  q('track').hidden = pages.length === 1 || instant
  q('track').innerHTML = pages
    .map(
      (label, i) =>
        '<span class="' +
        (index === i ? 'active' : '') +
        '"><b>' +
        (i + 1) +
        '</b>' +
        label +
        '</span>',
    )
    .join('')
  q('contact').hidden = summary || (!editing && guided && index !== 0)
  q('shipping').hidden = summary || (!editing && guided && index !== 1)
  q('summary').hidden = !summary
  q('saved').hidden = !user || spec.address !== 'button'
  q('payment').hidden = !final
  q('back').hidden = editing || instant || !index
  q('address').textContent = address()
  q('discount').hidden = !discount
  document.querySelector('.price').textContent = price()
  q('submit').textContent = editing
    ? 'Save address'
    : final
      ? 'Place order — ' + price()
      : 'Continue'
  q('error').textContent = ''
}
q('saved').onclick = restore
q('edit').onclick = () => {
  editing = true
  draw()
}
q('back').onclick = () => {
  index--
  draw()
}
q('reset').onclick = q('again').onclick = () => location.reload()
q('coupon').hidden = spec.promo !== 'visible'
q('reveal').hidden = spec.promo !== 'hidden'
q('reveal').onclick = () => {
  q('coupon').hidden = false
  q('reveal').hidden = true
  fields.promo.focus()
}
function apply() {
  discount = value('promo').toUpperCase() === 'MONO10'
  q('notice').textContent = discount ? '10% off applied' : 'Invalid promo code'
  draw()
}
q('apply').onclick = apply
fields.promo.oninput = () => {
  if (discount) {
    discount = false
    draw()
  }
  q('notice').textContent = ''
}
form.onsubmit = (e) => {
  e.preventDefault()
  if (submitted) return
  for (const input of form.querySelectorAll('input[required]')) {
    if (input.closest('[hidden]')) continue
    if (!input.checkValidity() || !input.value.trim()) {
      q('error').textContent =
        input.name === 'zip'
          ? 'Enter a 5-digit ZIP code.'
          : 'Check ' + input.closest('label').textContent.toLowerCase() + '.'
      input.focus()
      return
    }
  }
  if (editing) {
    editing = false
    draw()
    return
  }
  if (index < pages.length - 1) {
    index++
    draw()
    return
  }
  if (value('promo') && !discount) {
    apply()
    if (!discount) return
  }
  submitted = true
  const order = {
    email: value('email'),
    name: name(),
    street: value('street'),
    zip: value('zip'),
    city: value('city'),
    cents: discount ? 13410 : 14900,
  }
  const orders = JSON.parse(sessionStorage.getItem('orders') || '[]')
  orders.push(order)
  sessionStorage.setItem('orders', JSON.stringify(orders))
  form.hidden = q('track').hidden = true
  q('done').hidden = false
  q('receipt').textContent = price() + ' · ' + address()
}
draw()
document.body.dataset.ready = 'yes'
