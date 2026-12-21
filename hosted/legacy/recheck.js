import { summarize, chooseWinner } from "../../engine/score.mjs";
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
async function exercise(design, id, catalog, signal) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.inert = true;
  frame.style.cssText =
    "position:fixed;left:-3000px;top:0;border:0;pointer-events:none;width:" +
    (id === "mobile" ? 390 : 880) +
    "px;height:844px";
  const qs = new URLSearchParams({
    design: JSON.stringify(design),
    user: id === "repeat" ? "returning" : "guest",
    test: "1",
  });
  const trail = [];
  const size =
    id === "standard" ? "154cm" : id === "repeat" ? "160cm" : "158cm";
  const variant = catalog.variants.find((v) => v.size === size);
  const qty = id === "pair" ? 2 : 1,
    cents = Number(variant.price.amount) * 100 * qty;
  const orders = [];
  let issue;
  try {
    const loaded = new Promise((resolve) => (frame.onload = resolve));
    frame.src = "/snow.html?" + qs;
    document.body.append(frame);
    const deadline = Date.now() + 12000;
    let ready = false;
    loaded.then(() => (ready = true));
    while (!ready || !frame.contentDocument?.querySelector("#buy")) {
      signal.throwIfAborted();
      if (Date.now() > deadline) throw Error("Shop did not load in time");
      await new Promise((r) => setTimeout(r, 30));
    }
    const doc = frame.contentDocument;
    doc.addEventListener("darwin-order", (e) => orders.push(e.detail));
    const get = (q) => doc.querySelector(q);
    const check = (ok, msg) => {
      if (!ok) throw Error(msg);
    };
    const layout = () => {
      if (id === "mobile")
        check(doc.documentElement.scrollWidth <= 390, "Mobile overflow");
    };
    const click = async (q, label, twice = false) => {
      signal.throwIfAborted();
      const el = get(q);
      check(el && !el.disabled, "Missing control: " + label);
      el.click();
      if (twice) el.click();
      trail.push(label);
      await tick();
      layout();
    };
    const pick = async (size) => {
      if (get("#sizes")) await click("#sizes", "Open sizes");
      const q = '[data-size="' + size + '"]';
      if (get(q)) await click(q, "Choose " + size);
    };
    layout();
    if (id === "switchSize") await pick("160cm");
    if (size !== "154cm") await pick(size);
    if (qty === 2) await click("#plus", "Add another board");
    await click("#buy", get("#buy").innerText.split(" ·")[0]);
    if (get("#view")) await click("#view", "View cart");
    if (get("#checkout")) await click("#checkout", "Checkout");
    const shown = get("#size")?.textContent;
    const total = get("#total")?.textContent;
    for (const [name, value] of Object.entries({
      name: "Alex Chen",
      street: "123 Market St",
      zip: id === "invalid" ? "12" : "94103",
    })) {
      const input = get("input[name=" + name + "]");
      if (input.value === value) continue;
      const win = frame.contentWindow;
      Object.getOwnPropertyDescriptor(
        win.HTMLInputElement.prototype,
        "value",
      ).set.call(input, value);
      input.dispatchEvent(new win.Event("input", { bubbles: true }));
      trail.push("Fill " + name);
      await tick();
    }
    if (id === "invalid") {
      await click("#submit", "Try invalid address");
      check(
        /ZIP/.test(get("[role=alert]")?.textContent) && orders.length === 0,
        "ZIP check failed",
      );
    } else {
      if (design.review) await click("#submit", "Review order");
      await click(
        get("#confirm") ? "#confirm" : "#submit",
        id === "duplicate" ? "Submit twice" : "Place test order",
        id === "duplicate",
      );
      const o = orders[0];
      check(orders.length === 1, "Expected exactly one order");
      const expected = (cents / 100).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
      });
      check(
        o.size === size &&
          o.merchandiseId === variant.id &&
          o.qty === qty &&
          o.cents === cents &&
          shown === size &&
          expected === total &&
          get("#receipt")?.textContent.includes(size + " · " + expected),
        "Expected " +
          size +
          " at " +
          expected +
          ". Received " +
          o.size +
          " at $" +
          o.cents / 100 +
          ".",
      );
    }
  } catch (e) {
    signal.throwIfAborted();
    issue = e.message;
  } finally {
    frame.remove();
  }
  return {
    id,
    pass: !issue,
    issue,
    actions: trail.length,
    trail,
    size: orders[0]?.size,
    cents: orders[0]?.cents,
  };
}
export async function runTests(exp, progress, signal) {
  const results = {},
    project = exp.project;
  const test = async (id) => {
    const checks = [];
    for (const scenario of Object.keys(project.scenarios)) {
      signal.throwIfAborted();
      const check = await exercise(
        exp.rows[id].design,
        scenario,
        project.catalog,
        signal,
      );
      checks.push(check);
      progress(id, check);
    }
    results[id] = checks;
  };
  await test("baseline");
  await Promise.all(["A", "B", "C"].map(test));
  const survivors = ["A", "B", "C"].filter(
    (k) => summarize(results[k], project).eligible,
  );
  if (exp.parents.every((id) => survivors.includes(id))) await test("evolved");
  const winner = chooseWinner(results, project);
  return {
    winner,
    results,
    survivors,
    stats: Object.fromEntries(
      Object.entries(results).map(([k, v]) => [k, summarize(v, project)]),
    ),
  };
}
