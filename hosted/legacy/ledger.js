const catalog = {
  name: "The Hydrogen Snowboard",
  url: "https://hydrogen.shop/products/v2-snowboard",
  recordedAt: "2026-12-21T00:46:50.951Z",
  variants: [
    {
      id: "gid://shopify/ProductVariant/41007289630776",
      size: "154cm",
      availableForSale: true,
      price: { amount: "500", currencyCode: "USD" },
      url: "https://hydrogen.shop/products/v2-snowboard?Color=Turquoise&Size=154cm&Binding+mount=Nested&Material=Carbon-fiber",
    },
    {
      id: "gid://shopify/ProductVariant/41007289729080",
      size: "158cm",
      availableForSale: true,
      price: { amount: "600", currencyCode: "USD" },
      url: "https://hydrogen.shop/products/v2-snowboard?Color=Turquoise&Size=158cm&Binding+mount=Nested&Material=Carbon-fiber",
    },
    {
      id: "gid://shopify/ProductVariant/41007289827384",
      size: "160cm",
      availableForSale: true,
      price: { amount: "700", currencyCode: "USD" },
      url: "https://hydrogen.shop/products/v2-snowboard?Color=Turquoise&Size=160cm&Binding+mount=Nested&Material=Carbon-fiber",
    },
  ],
  images: [
    {
      file: "rider.jpg",
      source:
        "https://cdn.shopify.com/s/files/1/0551/4566/0472/products/PDP5.jpg?v=1655932274&width=750&height=940&crop=center",
    },
    {
      file: "board.jpg",
      source:
        "https://cdn.shopify.com/s/files/1/0551/4566/0472/files/Main_7dd3f38c-b500-42c8-9033-3c3c847fe154.jpg?v=1710175613&width=750&height=940&crop=center",
    },
  ],
};
const orders = new Map();
export function orderFor(id) {
  return orders.get(id);
}
export function placeTestOrder({
  orderId,
  merchandiseId,
  qty,
  cents,
  address,
}) {
  const v = catalog.variants.find((x) => x.id === merchandiseId);
  if (
    !v?.availableForSale ||
    !/^[a-f0-9-]{36}$/.test(orderId) ||
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > 10
  )
    throw Error("Invalid order");
  if (
    !address?.name?.trim() ||
    !address.street?.trim() ||
    !/^\d{5}$/.test(address.zip)
  )
    throw Error("Invalid shipping address");
  const total = Math.round(Number(v.price.amount) * 100) * qty;
  if (total !== cents) throw Error("Cart total differs from catalog");
  const order = {
    orderId,
    merchandiseId,
    qty,
    size: v.size,
    cents: total,
    currency: v.price.currencyCode,
  };
  const existing = orderFor(orderId);
  if (existing && JSON.stringify(existing) !== JSON.stringify(order))
    throw Error("Order already finalized");
  if (!existing) orders.set(orderId, order);
  if (orders.size > 500) orders.delete(orders.keys().next().value);
  return existing || order;
}
