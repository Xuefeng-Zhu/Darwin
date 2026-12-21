import { placeTestOrder } from "./ledger.js";
import React, { useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import {
  getSelectedVariant,
  canAddToCart,
  createCartStore,
  formatMoney,
  findCartLineByMerchandiseId,
} from "@shopify/hydrogen";
import {
  ShoppingBag,
  Check,
  ChevronDown,
  ArrowRight,
  Mountain,
} from "lucide-react";
import "@fontsource-variable/geist";
import "./snow.css";

const get = async (key) => (await fetch("/hydrogen/" + key + ".json")).json();
const args = new URLSearchParams(location.search);
const catalog = await get("catalog");
const flow = args.has("design")
  ? JSON.parse(args.get("design"))
  : await get("flow");
const known = args.get("user") === "returning";
const profile = { name: "Alex Chen", street: "123 Market St", zip: "94103" };
const price = (money) => String(formatMoney(money, { locale: "en-US" }));
const store = createCartStore({ initialData: { cart: null } });
const orderId = crypto.randomUUID();
function add(variant, qty) {
  const totalAmount = {
    ...variant.price,
    amount: String(Number(variant.price.amount) * qty),
  };
  store.hydrate({
    ...store.getState().data,
    id: crypto.randomUUID(),
    lines: {
      nodes: [
        {
          id: "board",
          merchandise: variant,
          quantity: qty,
          cost: { totalAmount },
        },
      ],
    },
    totalQuantity: qty,
    cost: {
      subtotalAmount: totalAmount,
      totalAmount,
      checkoutChargeAmount: totalAmount,
    },
  });
}
function Shop() {
  const [selected, choose] = useState("154cm"),
    [count, change] = useState(1),
    [stage, go] = useState("shop"),
    [open, toggle] = useState(false);
  const [address, setAddress] = useState(
    known && flow.address === "saved"
      ? profile
      : { name: "", street: "", zip: "" },
  );
  const [error, warn] = useState(""),
    [receipt, finish] = useState(null),
    [sending, send] = useState(false);
  const cart = useSyncExternalStore(store.subscribe, store.getState).data;
  const options = [
    {
      name: "Size",
      values: catalog.variants.map((v) => ({
        name: v.size,
        selected: v.size === selected,
        variant: v,
      })),
    },
  ];
  const variant = getSelectedVariant(options);
  const line = findCartLineByMerchandiseId(cart.lines.nodes, variant.id);
  const pick = (v) => {
    choose(v);
    toggle(false);
  };
  const pending = React.useRef(false);
  const place = async () => {
    if (pending.current || sending || receipt) return;
    pending.current = true;
    send(true);
    try {
      const order = placeTestOrder({
        orderId,
        merchandiseId: line.merchandise.id,
        qty: line.quantity,
        cents: Math.round(Number(cart.cost.totalAmount.amount) * 100),
        address,
      });
      if (args.has("test"))
        document.dispatchEvent(
          new CustomEvent("darwin-order", { detail: order }),
        );
      finish(order);
      go("done");
    } catch (e) {
      pending.current = false;
      warn(e.message);
    } finally {
      send(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    if (!/^\d{5}$/.test(address.zip)) {
      warn("Enter a valid five-digit ZIP code.");
      return;
    }
    if (!address.name.trim() || !address.street.trim()) {
      warn("Complete the delivery address.");
      return;
    }
    warn("");
    if (flow.review) go("review");
    else place();
  };
  const shopping = ["shop", "added"].includes(stage);
  return (
    <main
      style={{
        "--accent": { black: "#121820", blue: "#234dd9", pine: "#03625c" }[
          flow.accent
        ],
      }}
    >
      <header>
        <b>
          <Mountain size={22} />
          Hydrogen
        </b>
        <span>Test store · No payment</span>
        <button
          id="bag"
          disabled={!line || !!receipt || sending}
          onClick={() => go("cart")}
        >
          <ShoppingBag size={18} />
          {cart.totalQuantity}
        </button>
      </header>
      <section>
        <figure>
          <img
            src={shopping ? "/hydrogen/rider.jpg" : "/hydrogen/board.jpg"}
            alt="The Hydrogen Snowboard"
          />
        </figure>
        <div className="content">
          {shopping ? (
            <>
              <small>SNOWDEVIL　/　ALL MOUNTAIN</small>
              <h1>{catalog.name}</h1>
              <strong className="amount">{price(variant.price)}</strong>
              <p>
                <i /> Turquoise　·　Carbon-fiber
              </p>
              <div className="size">
                Size <b>{selected}</b>
              </div>
              {flow.picker === "default" ? (
                <div className="fixed">Quick buy · Standard size</div>
              ) : (
                <>
                  {flow.picker === "menu" && (
                    <button id="sizes" onClick={() => toggle(!open)}>
                      Choose size <ChevronDown size={17} />
                    </button>
                  )}
                  {(flow.picker === "buttons" || open) && (
                    <div className="sizes">
                      {catalog.variants.map((v) => (
                        <button
                          key={v.id}
                          data-size={v.size}
                          aria-pressed={v.size === selected}
                          onClick={() => pick(v.size)}
                        >
                          {v.size}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              <div className="quantity">
                Quantity{" "}
                <button
                  disabled={count === 1}
                  onClick={() => change(count - 1)}
                >
                  −
                </button>
                {count}
                <button id="plus" onClick={() => change(count + 1)}>
                  +
                </button>
              </div>
              <button
                id="buy"
                disabled={!canAddToCart(catalog, options)}
                onClick={() => {
                  add(variant, count);
                  go(
                    { bag: "added", drawer: "cart", direct: "shipping" }[
                      flow.route
                    ],
                  );
                }}
              >
                {flow.route === "direct" ? "Buy now" : "Add to cart"} ·{" "}
                {price({
                  ...variant.price,
                  amount: String(Number(variant.price.amount) * count),
                })}
                <ArrowRight size={18} />
              </button>
              {stage === "added" && (
                <button id="view" onClick={() => go("cart")}>
                  Added · View cart ↗
                </button>
              )}
            </>
          ) : (
            <>
              {stage === "done" && (
                <span className="tick">
                  <Check size={28} />
                </span>
              )}
              <h1>
                {
                  {
                    cart: "Your cart",
                    shipping: "Shipping",
                    review: "Review order",
                    done: "Test order confirmed",
                  }[stage]
                }
              </h1>
              <div className="line">
                <b>{catalog.name}</b>
                <p>
                  Turquoise · <b id="size">{line.merchandise.size}</b> · Qty{" "}
                  {line.quantity}
                </p>
              </div>
              <div className="total">
                Total <strong id="total">{price(cart.cost.totalAmount)}</strong>
              </div>
              {stage === "cart" && (
                <button id="checkout" onClick={() => go("shipping")}>
                  Checkout <ArrowRight size={17} />
                </button>
              )}
              {stage === "shipping" && (
                <form onSubmit={submit}>
                  {Object.entries({
                    name: "Full name",
                    street: "Street address",
                    zip: "ZIP code",
                  }).map(([k, label]) => (
                    <label key={k}>
                      {label}
                      <input
                        name={k}
                        autoComplete="off"
                        value={address[k]}
                        onChange={(e) =>
                          setAddress({ ...address, [k]: e.target.value })
                        }
                      />
                    </label>
                  ))}
                  <button disabled={sending} id="submit">
                    {flow.review ? "Review order" : "Place test order"}
                  </button>
                </form>
              )}
              {stage === "review" && (
                <>
                  <p>
                    {address.name} · {address.street} · {address.zip}
                  </p>
                  <button id="confirm" disabled={sending} onClick={place}>
                    Place test order
                  </button>
                </>
              )}
              {receipt && (
                <>
                  <p id="receipt">
                    {receipt.size} ·{" "}
                    {price({
                      amount: String(receipt.cents / 100),
                      currencyCode: "USD",
                    })}{" "}
                    · No charge
                  </p>
                  <button id="reset" onClick={() => location.reload()}>
                    Shop again
                  </button>
                </>
              )}
              {error && <p role="alert">{error}</p>}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
createRoot(document.getElementById("shop")).render(<Shop />);
