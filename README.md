# Darwin · Website experiments

Darwin runs one visitor goal on public pages. It looks for a working route, checks the original page for evidence, then tries alternative arrangements of the site's existing controls in temporary browser sessions. The site owner receives measurements and implementation instructions. Darwin never deploys a design.

[Open the interactive workspace](https://darwin-nexus-lab.vercel.app/) · [Bookstore replay](https://darwin-nexus-lab.vercel.app/?experiment=18f7b079-2847-40ff-88a9-19600f818f58) · [Django exclusions](https://darwin-nexus-lab.vercel.app/?experiment=60bd5a46-fee6-48d8-9099-8c2a5f07cef7)

![Darwin comparing the original bookstore and variant C on the local runner](docs/workspace.jpg)

## Should a bookstore move a category or make it easier to read?

Our visitor wanted an in-stock science fiction book under £40. Darwin opened the product page for *The Project* and verified £10.65 and 15 available copies. Nexus Auto handled 12 model calls. DeepSeek proposed the designs, and GLM helped explore an alternate route. The browser completed 30 trials. A larger label with more breathing room scored 78.71, narrowly ahead of the evolved design at 78.66 and the original at 78.25. Action counts stayed at two on desktop and four on mobile. Treat that result as a hypothesis to test with readers.

The [public evidence packs](hosted/public/experiments) also include an earlier Django run where all three candidates were excluded. Check scores recalculates the decisions from saved data in your browser. Replay, the model log and ZIP exports work online. Fresh public URL experiments, Try it and live rechecks run on your machine with Playwright. Open locally passes the URL and goal to that runner for your review. The Vercel deployment contains no API key. Use `npm run build:public` to produce the hosted version. Earlier [checkout](https://darwin-nexus-lab.vercel.app/?legacy) and [Python.org](https://darwin-nexus-lab.vercel.app/?case=python) examples remain accessible.

I used Codex during development and asked Nexus Auto to draft the [scoring function](engine/live/score.mjs). The [development record](scripts/workspace-development.json) and [tests](test/live.test.mjs) document how the model was used and how regressions are checked.

## Start on your computer

Use Node 22.14 or newer and npm. Run the following from this directory.

```sh
npm ci
npm run lab
```

Darwin uses the installed Chrome on macOS or Linux when detected. Otherwise run `npx playwright install chromium` before starting. For new experiments, put a dedicated Fireworks key in the private, ignored file `.env.local` as `FIREWORKS_API_KEY=your_key` and restart. Never put the key in a URL, goal or client code. A new copy contains no credentials. The server listens on [127.0.0.1:4387](http://127.0.0.1:4387/). To choose a different port, use `PORT=4388 npm run lab`.

## Run and inspect

1. Enter a full public URL and a concrete visitor goal at `/` or `/?new`. For example, open [Books to Scrape](https://books.toscrape.com/) and ask for an in-stock science fiction book below £40 with its price and availability verified on the product page. Alternatively start at [Django documentation](https://docs.djangoproject.com/en/stable/) and ask for the pip command to install an official release.
2. **Start experiment** uses Nexus Auto to define conditions, select browser actions and evaluate original text in a separate request. The server checks that quotations occur on the original page. A second route is attempted where possible. The verified path with fewer recorded actions supplies the baseline. The original and candidate scores use that same path. Navigation, scrolls and the original destination are visible under **Goal evidence**.
3. The designer receives control descriptions, permitted changes and observed metrics. Only changes from a fixed instruction set can run. These include rearranging an eligible list, outlining or enlarging a control, changing spacing, opening a disclosure and clarifying a short label. The original URL and observed options must remain intact. To discard changes, open Original in a fresh session. The user can stop a run at any time.
4. **Overview** records success and median measurements by viewport, disqualifications, model hypotheses, source quotations and the score calculation. **Replay** shows matching rounds side by side in frame order. **Try it** opens a new live session and permits only the verified action sequence and values. Use the arrows to reach controls outside the viewport. No manual attempt changes any scores. An idle preview expires after two minutes.
5. **Retest** reopens the site with saved checks and version rules. **Verify current site** replays the task only on today's unmodified site. Both work without inference. **Evolve again** starts new planning and uses earlier observations where available. Each gets a new local record. A changed control, redirect or fact can invalidate a saved route. Start a new experiment to investigate that new state.
6. **Export** downloads Readme.txt, report.json, the captured JPEG frames and test.json. Import test.json from the home page and inspect the steps before choosing **Verify current site**. This accepts saved checks and resolves them against live controls. It does not load previous scores or execute code from the file. Portable checks require a consistent host and verified evidence. A fresh experiment uses the prefilled URL and goal. A URL alone does not supply the original source code, so the handoff describes implementation and acceptance checks rather than a mergeable patch.

## How to interpret the results

Each candidate and the original receive three independent browser visits at 1280×800 and three at 390×844. The first four versions alternate across rounds. If two or more distinct candidates qualify, Nexus can recombine their tested changes and Darwin measures that child separately. Five versions give 30 scored visits. An exact repeat cannot become a new winner. A tie keeps the original.

The success rate cannot fall on either viewport. Control regressions disqualify a candidate. On a comparable interruption one new visit can replace the invalid sample. Missing trials or a baseline with no success on either required device prevent a recommendation. Measurements of an unsuccessful task remain in the report. A separate filter probe exercises another native selection or checkbox state and restores the initial state where supported. A missing alternate setting is disclosed.

Desktop and mobile count equally. Success contributes 40 points times the pass fraction. Actions and browser time contribute 20 and 15 times the respective original median divided by the sum of that median and the candidate median. Successful trials supply the medians. Browser time counts the actions and their waits, excluding initial page setup, inference, screenshot capture and auxiliary probes. The final 25 points estimate discoverability from initial visibility, path length and scrolling (15), plus text size, target height and overflow (10). Three observations per device are sensitive to timing noise. These scripted scores cannot establish human preference, conversion lift or overall site quality.

## Scope and data

- Use public anonymous sites where you may run repeated visits. The browser uses fresh contexts, read-only navigation, public GET searches, selected native filters and disclosures. It blocks non-GET requests, private destinations, risky controls, cross-origin document navigation after the initial resolution, popups and downloads. Public assets can use other origins. No general-purpose tool can infer the server-side effects of every GET. Do not target state-changing links.
- The task must be verifiable at one destination. Sign-in, payment, cart changes, captchas, complex custom widgets and apps requiring unsupported requests can block verification. A single discovered route can also fail on a different mobile layout. The checker can miss context or misunderstand a goal. Review the quotations and frames before implementation.
- Local history and screenshots live in `.data/workspace/`. Keep this directory private. Review exports before sharing. The server sends the goal, selected public text and controls, and relevant measurements to Nexus. Images and the model credential stay on the local side of the workspace UI. Do not include sensitive data. Each manually started experiment is limited to seven main control decisions per path, 32 actions per measured trial, 32 model calls and 18 minutes. No daily count is imposed by the app. Fireworks usage and service limits apply.
- Run `npm test` for offline tests and `npm run build` to rebuild. Run `node scripts/verify-workspace.mjs` after a completed local experiment to check stored JPEG files, measured scores, recombination and verdicts. This audit uses no external service.

---

# Earlier examples and saved snapshots

Open [earlier demos](http://127.0.0.1:4387/?legacy) or [the checkout setup](http://127.0.0.1:4387/?legacy&new) for the previous tools. The rest of this document covers those earlier modes only. Their snapshot receipts, usage limits and checkout scores are separate from Website experiments.

## Previous checkout and snapshot experiments

Darwin helps product engineers compare interface changes in a browser. Give it a task, define what a correct result looks like, and test competing designs. Darwin rejects broken flows, combines changes from passing designs, then retests the new version before recommending an export.

![Two browser experiments. The Hydrogen checkout took 28 actions before and 14 after. Three Python.org links took 14 actions before and 3 after on the walkthrough snapshot.](docs/two-tasks.png)

## Two tasks, one evaluation engine

| Task | What must stay true | Measured result | Review the change |
| --- | --- | --- | --- |
| [Buy the right snowboard](#watch-the-hydrogen-experiment) | Correct variant, quantity, amount and one test order | 28 → 14 clicks and field fills across three orders, 8/8 checks | [Git configuration patch](docs/hydrogen-flow.patch) |
| [Find three developer resources](#try-a-public-url) | Same destinations, original links retained, usable mobile layout | 14 → 3 scrolls and clicks across three paths, 5/5 checks | [HTML navigation fragment](docs/navigation/quick-links.html) |

**Why test both?** The five-action checkout bought the wrong size. The correct one took six. On Python.org, every candidate passed, yet the fastest initial design needed two actions per link. Combining a visible bar with all three links brought that down to one. The same selection rule handles both outcomes.

The [runner](engine/lab.mjs) tests a baseline and three candidates, passes eligible designs into a combination step, then checks the result in fresh browser sessions. The [scorer](engine/score.mjs) requires a complete passing suite and ranks eligible designs by total actions on the chosen paths. An unchanged baseline wins a tie. Each [project](engine/projects/) defines its own allowed changes, checks, actions and export format. Supporting a different task requires those definitions. Neither experiment deploys changes or measures conversion.

**Review the evidence** · [Wrong order](docs/wrong-size.jpg) · [Three checkout receipts](docs/checkout-replay.jpg) · [Correct order](docs/test-order.jpg) · [Navigation before and after](docs/navigation/compare.jpg) · [Navigation replay](docs/navigation/receipt.jpg)

## Local start

Use Node 22.14+ and npm. The app uses Google Chrome on macOS or Linux when detected. On machines without Chrome, run `npx playwright install chromium` after installing dependencies.

```sh
npm ci
npm run lab
```

Open [the lab](http://127.0.0.1:4387/?legacy). The local server binds only to 127.0.0.1. No key is needed to explore the recorded run, retry the local presets, or verify the measurements. Use a different port with `PORT=4388 npm run lab`. Keep demo data fictional. No real payment service is involved.

## Quick walkthrough

1. Open the local lab and inspect **A → Details**. Use **Replay → Play** to compare the wrong order with the baseline and winner. This saved experiment used Nexus Auto with one documented local fallback.
2. Click the action count next to **Evolved**, then **Try as guest**. Choose **158cm → Buy now** and use fictional test details such as Alex Chen, 123 Market St, 94103. Choose **Place test order**. Verify the $600 receipt. Close the preview and choose **Compare → Export patch**.
3. Close Compare. Choose **Website URL** and analyze `https://www.python.org/`. Pick **Contributing**, **Developer's Guide** and **Issue Tracker**. Choose **Continue → Local presets → Start local run**. The page import needs internet access. The local run makes no inference requests.
4. Compare the three path counts and export the HTML. A fresh capture may produce a different baseline. The [recorded walkthrough](docs/navigation/local.json) and [earlier Nexus run](docs/navigation/nexus.json) document two different snapshots.

## Try a public URL

Can someone new to Python find the contribution page, developer guide and issue tracker? In the [walkthrough capture](docs/navigation/targets.jpg), each path on the original snapshot took four or five interactions. All three candidates passed. A put two links in a top bar, B put all three in a menu, and C put one in a floating dock. The new design combined the bar and the full link set.

| Walkthrough run | Contributing | Developer's Guide | Issue Tracker | Total | Checks |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 4 | 5 | 5 | 14 | 5/5 |
| A · Top bar | 1 | 1 | 5 | 7 | 5/5 |
| B · Menu | 2 | 2 | 2 | 6 | 5/5 |
| C · Bottom dock | 1 | 5 | 5 | 11 | 5/5 |
| Evolved | 1 | 1 | 1 | 3 | 5/5 |

[Walkthrough results](docs/navigation/results.jpg) · [Local preset report](docs/navigation/local.json) · [Nexus Auto report](docs/navigation/nexus.json) · [Exported HTML](docs/navigation/quick-links.html)

**Why two baselines?** A previous Nexus Auto experiment measured 12 → 3 on an earlier snapshot. All three targets needed three scrolls and one click each. On the fresh local-preset run, two targets required one additional scroll each. In both cases, each new shortcut took one click. These are separate runs with different page captures and generation modes. The numbers do not isolate the effect of a model.

### Run the navigation example

1. Select **Website URL**. Enter a public, non-sensitive website address such as `https://www.python.org/` and choose **Analyze URL**. Choose one to three visible text links. For the developer onboarding example select Contributing, Developer’s Guide and Issue Tracker.
2. Select local presets or Nexus Auto. The app tests the original page, a two-link bar, a collapsible menu and a single-link dock. The last design can combine a different layout with all selected destinations. Nexus receives target IDs, text lengths, vertical positions and design metrics. It chooses constrained traits, link order and coverage. The layout families and link budgets for the three initial designs are fixed.
3. Select **Replay** to inspect the actual frames or **Compare** to export an HTML navigation fragment. Review the links and styles before using the fragment on your own site. Exports never modify the origin.

The server downloads public HTML and a limited number of stylesheets and images without sending browser cookies. Local snapshots and reports are kept under the ignored `.data` folder. No forms, browser login, client-side app scripts or transactions are supported. The static layout can differ substantially from the interactive page. Some sites provide no usable content without scripts.

Each path starts at the top of a separate 1280 × 800 viewport. A visible target gets a click. Otherwise the runner opens the shortcut menu when available or scrolls down by up to 640 pixels at a time. The check matches a local receipt to the captured URL without visiting the destination. Separate checks cover retained paths and mobile layout at 390 pixels. The score measures this scripted policy on the selected links only. It cannot establish conversion, human discovery time or the availability of external destinations. Winners are chosen by total actions, with ties favoring the baseline, then the evolved design.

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

## Reproduce the checkout result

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

## Verify the saved reports and the earlier Mono example

```sh
npm test
node docs/verify-evidence.mjs
npm run verify
```

The first command checks scoring, the design schema and evidence integrity. The second checks the two navigation records and the checkout record against the shared scorer without network calls. The third re-runs the saved designs against the included Mono shop with fresh browser contexts and no model calls. A final negative control changes the simulated order amount in memory while leaving the discounted receipt visible. The faulty checkout must be rejected.

If the app is already running, `node scripts/run.mjs offline` starts a new local experiment. New runs record their own frames during execution.

## Optional live Nexus integration

Store a dedicated Fireworks Nexus key in a private, ignored `.env.local` file as `FIREWORKS_API_KEY=...` and restart. The key stays on the server. Select **Nexus Auto** in the experiment dialog to make four requests to the [Fireworks API](https://docs.fireworks.ai/nexus/apis-and-sdks). Inference consumes your allowance. The lab counts up to three Nexus experiments in local history, including both bundled experiments. This local counter is not a provider spending limit. No feedback is posted to the Signals API.

* The three parallel prompts specify distinct constraints for A, B and C. The model selects configuration values from the shared design space. The fourth prompt receives only eligible designs, pass counts and measured costs. The validator rejects attributes outside that pool. If all candidates fail, Darwin retains the baseline. The new design may tie or lose. All four responses in the Mono run reported `deepseek-v4p1-flash-1214-ultrafast`. The server validates the fields and never executes model-generated JS during experiments.
* The Mono checkout runner uses independent Playwright checks. It compares the actual mock order record against the expected price, shopper, shipping address, order count and displayed receipt. It also checks invalid codes, invalid ZIPs, repeated submission, mobile overflow and address changes. Each deliberate click or fill in the three purchase paths counts once. Form focus, typing length and scrolling are outside this metric.
* The default objective minimizes the sum across those three paths. Alternative goals prioritize guest or returning-customer actions, then total actions. Exact ties favor baseline, evolved, then alphabetical order.
* The Mono shop is a constrained demo in `public/mono`. Arbitrary repository imports, real payment processing, backend concurrency guarantees, conversion measurement and deployment are out of scope. The duplicate-submit check covers two immediate client-side submissions in one page. Mobile testing uses a 360 px viewport.

## Build notes

The local coding workflow used Codex for implementation and tests. A direct Nexus Auto coding request generated the initial scoring module. Its reviewed version in `engine/score.mjs` adds a check for the exact number of results. The development prompt and usage metadata are in `scripts/development.json`. Running `scripts/design-score.mjs` requests a new candidate in the ignored data directory and requires a key. It never replaces the reviewed source. Image Gen provided the Mono design reference and fictional headphones image. The UI uses React, Vite, Geist and Lucide. Playwright drives the app in real headless browser sessions.
