import { readFileSync } from 'node:fs'
export const catalog = JSON.parse(readFileSync('public/hydrogen/catalog.json'))
const orders = new Map()
export function orderFor(id) {
  return orders.get(id)
}
export function placeTestOrder({ orderId, merchandiseId, qty, cents, address }) {
  const v = catalog.variants.find((x) => x.id === merchandiseId)
  if (
    !v?.availableForSale ||
    !/^[a-f0-9-]{36}$/.test(orderId) ||
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > 10
  )
    throw Error('Invalid order')
  if (!address?.name?.trim() || !address.street?.trim() || !/^\d{5}$/.test(address.zip))
    throw Error('Invalid shipping address')
  const total = Math.round(Number(v.price.amount) * 100) * qty
  if (total !== cents) throw Error('Cart total differs from catalog')
  const order = {
    orderId,
    merchandiseId,
    qty,
    size: v.size,
    cents: total,
    currency: v.price.currencyCode,
  }
  const existing = orderFor(orderId)
  if (existing && JSON.stringify(existing) !== JSON.stringify(order))
    throw Error('Order already finalized')
  if (!existing) orders.set(orderId, order)
  if (orders.size > 500) orders.delete(orders.keys().next().value)
  return existing || order
}
