# Darwin · Shopify Hydrogen shopping lab

Darwin measures how many clicks and form fills it takes to buy the intended snowboard. It drops designs that fail a browser check and tests a new combination of the surviving designs. In the [recorded experiment](hydrogen-example/report.json), the three orders took **14 actions instead of 28**. A faster design bought the wrong size.

![Darwin eliminates the quickest checkout and verifies a combination of the two survivors](docs/experiment.jpg)

**Review in one minute** · [Wrong-size receipt](docs/wrong-size.jpg) · [Model choices and measurements](hydrogen-example/report.json) · [Winning configuration diff](docs/hydrogen-flow.patch) · [Scoring code](engine/score.mjs)

## Local start

Use Node 22.14+ and npm. The app uses Google Chrome on macOS or Linux when detected. On machines without Chrome, run `npx playwright install chromium` after installing dependencies.

```sh
npm ci
npm run lab
```

Open [the lab](http://127.0.0.1:4387/). The local server binds only to 127.0.0.1. No key is needed to explore the recorded run, retry the local presets, or verify the measurements. Use a different port with `PORT=4388 npm run lab`. Keep demo data fictional. No real payment service is involved.

## Watch the Hydrogen experiment

The source is [The Hydrogen Snowboard](https://hydrogen.shop/products/v2-snowboard). The public demo store recording ends after adding one 158 cm board at $600 to the cart. The experiment and confirmation use a separate [local test shop](http://127.0.0.1:4387/snow.html) built with [Shopify Hydrogen](https://github.com/Shopify/hydrogen) and a [snapshot of three variants](public/hydrogen/catalog.json). Source URLs for the product and images are in the snapshot. The baseline is the local shop. All test orders are in memory, with no Shopify checkout, payment, fulfillment or production changes.

1. Open **Details** on A. It sent the 154 cm board at $500 instead of 158 cm at $600. The ledger calculates the total from the merchandise ID and quantity. The runner checks this record, the requested variant, the cart and the receipt.
2. Read the inheritance badges. B contributed size buttons, C provided direct purchase and removed the review screen. Both designs used saved details for returning customers.
3. Use **Replay** to compare three browser recordings by action count. Open **Compare** for the breakdown and **Export patch** for the Git diff. **Download JSON** saves the complete experiment report separately.
4. Use **Run experiment → Local presets** for a fresh offline run. The other experiments are available through **History** and **Website URL**.

| Design | Guest 158 cm | Returning 160 cm | Guest 154 cm | Total | Checks |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 10 | 10 | 8 | 28 | 8/8 |
| A · Quick buy | 5 | 2 | 5 | 12 | 2/8 |
| B · Size buttons | 8 | 5 | 7 | 20 | 8/8 |
| C · Express | 7 | 4 | 5 | 16 | 8/8 |
| Evolved | 6 | 3 | 5 | 14 | 8/8 |

Each click or field fill counts once. Focus and keystrokes are excluded. The other five checks cover size changes, two units, invalid ZIP, mobile checkout and duplicate submission. The reduction applies to scripted actions only. The experiment does not measure conversion rates or savings on the public store.

### Nexus and recovery

The three initial design families have constraints. A deliberately skips size selection. Its model response failed JSON parsing, so the experiment resumed under the same ID using the local stress-test preset for A. The saved baseline and Nexus responses for B and C were retained. The fourth and final request used the verified B and C results to produce the winner. The report preserves the interruption, recovery and per-row provenance. Future malformed responses fall back to a validated local configuration without a retry.

### What the patch changes

The patch targets only `public/hydrogen/flow.json`. It changes the size menu to buttons, goes directly to shipping, fills saved addresses for returning shoppers and skips review. It keeps the black accent. The patch expects this project's React storefront and its original settings. It contains no credentials, customer data or Shopify deployment commands.

To check and apply the downloaded file from the project directory, use the following commands. Keep the original baseline for reproducing the demo.

```sh
git apply --check /path/to/hydrogen-flow.patch
git apply /path/to/hydrogen-flow.patch
npm run lab
```

After applying it, open [the test shop](http://127.0.0.1:4387/snow.html) to see the changed defaults. The recorded experiment remains fixed. To repeat all 40 checks from recorded settings on a fresh installation, run `npm run build` then `npm run verify:hydrogen`. No model key is required.

## Reproduce the buildathon result

The recorded experiment used four calls to Fireworks Nexus Auto. The first three requests proposed settings in different design families. B used `deepseek-v4p1-flash-1214-ultrafast` and C used `glm-5p3-flash`. A fell back locally as described above. The final request used `deepseek-v4p1-flash-1214-ultrafast` for recombination. The report records the interruption, so its wall-clock duration includes debugging time. An earlier, separate development request produced a [first draft of the scoring logic](scripts/development.json).

For a deterministic check, run `npm test`, then `npm run build` and `npm run verify:hydrogen`. The verifier uses the five saved designs with fresh browser sessions and compares each action trail and outcome to the archived record. It defaults to port 4396. A new local preset run uses different B and C settings. A new live Nexus run can produce different results.

## Earlier Mono checkout

Choose the Mono checkout recording in **History**.

1. Open **Details** on A to see a simulated $149.00 order where MONO10 should have reduced the total to $134.10. The speed-first design deliberately removes the promo widget as a stress test. No checks depend on the variant name.
2. Inspect the connection from B and C to the new design. Each badge shows which eligible parent had the same value for that setting. Matching values can come from both parents.
3. Choose **Replay** and press **Play**. Watch baseline, eliminated and winning designs side by side. The scrubber follows clicks and fills. Receipts come from the browser sessions that generated the report.
4. Open **Compare** to see the three paths. Use **Export patch** to download the winning configuration and `git apply --check /path/to/mono-checkout.patch` to validate it before applying. Rebuild and restart after applying.
5. Use **Run experiment → Local presets → Start local run** for new browser checks without model calls. The deterministic presets differ from live generation. Find earlier runs under **History**. A [blank experiment view](http://127.0.0.1:4387/?new) is available for live demonstrations.

## Recorded Mono Nexus Auto experiment

The [run report](showcase/report.json) includes design settings, model metadata, per-action trails and times. The [showcase](showcase/) includes all 40 final screenshots plus every action frame for the three purchase paths. The verification event was recorded 51.36 seconds after start on the development Mac.

| Checkout | Guest | Returning | Promo | Total | Checks | Outcome |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Baseline | 9 | 4 | 12 | 25 | 8/8 | Reference |
| A · Minimal | 6 | 1 | 6 | 13 | 6/8 | Eliminated |
| B · Guided | 8 | 1 | 10 | 19 | 8/8 | Eligible |
| C · Express | 7 | 1 | 10 | 18 | 8/8 | Eligible |
| Evolved | 6 | 1 | 8 | 15 | 8/8 | Selected |

The coupon runner completes the **simulated** order even when no promo widget is present, so the test can inspect the amount in the order ledger. A also fails the invalid-code check because the browser cannot enter an invalid code. Its 13 actions include a failed attempt and cannot be counted as a valid improvement. A control run with all checks passing remains in [the earlier example](example/report.json).

Nexus combined B’s single name field and visible promo input with C’s one-page layout and direct submission. Both parents used the saved-address card. The new design passed all eight checks. The 40% reduction covers three scripted purchase paths only. Conversion, elapsed checkout time and actual payments are outside this demo.

## Try a public URL

1. Select **Website URL**. Enter a public, non-sensitive website address such as `https://www.python.org/` and choose **Analyze URL**. Choose one to three visible text links. For the developer onboarding example select Contributing, Developer’s Guide and Issue Tracker.
2. Select local presets or Nexus Auto. The app tests the original page, a two-link bar, a collapsible menu and a single-link dock. The last design can combine a different layout with all selected destinations. Nexus receives target IDs, text lengths, vertical positions and design metrics. It chooses constrained traits, link order and coverage. The layout families and link budgets for the three initial designs are fixed.
3. Select **Replay** to inspect the actual frames or **Compare** to export an HTML navigation fragment. Review the links and styles before using the fragment on your own site. Exports never modify the origin.

The server downloads public HTML and a limited number of stylesheets and images without sending browser cookies. Local snapshots and reports are kept under the ignored `.data` folder. No forms, browser login, client-side app scripts or transactions are supported. The static layout can differ substantially from the interactive page. Some sites provide no usable content without scripts.

Each path starts at the top of a separate 1280 × 800 viewport. A visible target gets a click. Otherwise the runner opens the shortcut menu when available or scrolls down by up to 640 pixels at a time. The check matches a local receipt to the captured URL without visiting the destination. Separate checks cover retained paths and mobile layout at 390 pixels. The score measures this scripted policy on the selected links only. It cannot establish conversion, human discovery time or the availability of external destinations. Winners are chosen by total actions, with ties favoring the baseline, then the evolved design.

## Reproduce the results

```sh
npm test
npm run verify
```

The first command checks scoring, the design schema and evidence integrity. The second re-runs the saved designs against the included Mono shop with fresh browser contexts and no model calls. A final negative control changes the simulated order amount in memory while leaving the discounted receipt visible. The faulty checkout must be rejected.

If the app is already running, `node scripts/run.mjs offline` starts a new local experiment. New runs record their own frames during execution.

## Optional live Nexus integration

Store a dedicated Fireworks Nexus key in a private, ignored `.env.local` file as `FIREWORKS_API_KEY=...` and restart. The key stays on the server. Select **Nexus Auto** in the experiment dialog to make four requests to the [Fireworks API](https://docs.fireworks.ai/nexus/apis-and-sdks). Inference consumes your allowance. The lab counts up to three Nexus experiments in local history, including both bundled experiments. This local counter is not a provider spending limit. No feedback is posted to the Signals API.

* The three parallel prompts specify distinct constraints for A, B and C. The model selects configuration values from the shared design space. The fourth prompt receives only eligible designs, pass counts and measured costs. The validator rejects attributes outside that pool. If all candidates fail, Darwin retains the baseline. The new design may tie or lose. All four responses in the Mono run reported `deepseek-v4p1-flash-1214-ultrafast`. The server validates the fields and never executes model-generated JS during experiments.
* The runner gates the designs with independent Playwright checks. It compares the actual mock order record against the expected price, shopper, shipping address, order count and displayed receipt. It also checks invalid codes, invalid ZIPs, repeated submission, mobile overflow and address changes. Each deliberate click or fill in the three purchase paths counts once. Form focus, typing length and scrolling are outside this metric.
* The default objective minimizes the sum across those three paths. Alternative goals prioritize guest or returning-customer actions, then total actions. Exact ties favor baseline, evolved, then alphabetical order.
* The Mono shop is a constrained demo in `public/mono`. Arbitrary repository imports, real payment processing, backend concurrency guarantees, conversion measurement and deployment are out of scope. The duplicate-submit check covers two immediate client-side submissions in one page. Mobile testing uses a 360 px viewport.

## Build notes

The local coding workflow used Codex for implementation and tests. A direct Nexus Auto coding request generated the initial scoring module. Its reviewed version in `engine/score.mjs` adds a check for the exact number of results. The development prompt and usage metadata are in `scripts/development.json`. Running `scripts/design-score.mjs` requests a new candidate in the ignored data directory and requires a key. It never replaces the reviewed source. Image Gen provided the Mono design reference and fictional headphones image. The UI uses React, Vite, Geist and Lucide. Playwright drives the app in real headless browser sessions.
