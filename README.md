# Darwin · Website lab

Darwin compares three navigation or checkout designs in Chrome. A fourth combines traits using the measured results. Every check must pass for a design to win.

## Local start

Use Node 22.14+ and npm. The app uses Google Chrome on macOS or Linux when detected. On machines without Chrome, run `npx playwright install chromium` after installing dependencies.

```sh
npm ci
npm run lab
```

Open [the lab](http://127.0.0.1:4387/). The local server binds only to 127.0.0.1. No key is needed to explore the recorded run, retry the local presets, or verify the measurements. Use a different port with `PORT=4388 npm run lab`. Keep demo data fictional. No real payment service is involved.

## Try a public URL

1. Enter a public, non-sensitive website address such as `https://www.python.org/` and choose **Analyze URL**. Choose one to three visible text links. For the developer onboarding example select Contributing, Developer’s Guide and Issue Tracker.
2. Select local presets or Nexus Auto. The app tests the original page, a two-link bar, a collapsible menu and a single-link dock. The last design can combine a different layout with all selected destinations. Nexus receives target IDs, text lengths, vertical positions and design metrics. It chooses constrained traits, link order and coverage. The layout families and link budgets for the three initial designs are fixed.
3. Select **Replay** to inspect the actual frames or **Compare** to export an HTML navigation fragment. Review the links and styles before using the fragment on your own site. Exports never modify the origin.

The server downloads public HTML and a limited number of stylesheets and images without sending browser cookies. Local snapshots and reports are kept under the ignored `.data` folder. No forms, browser login, client-side app scripts or transactions are supported. The static layout can differ substantially from the interactive page. Some sites provide no usable content without scripts.

Each path starts at the top of a separate 1280 × 800 viewport. A visible target gets a click. Otherwise the runner opens the shortcut menu when available or scrolls down by up to 640 pixels at a time. The check matches a local receipt to the captured URL without visiting the destination. Separate checks cover retained paths and mobile layout at 390 pixels. The score measures this scripted policy on the selected links only. It cannot establish conversion, human discovery time or the availability of external destinations. Winners are chosen by total actions, with ties favoring the baseline, then the evolved design.

## Try the included checkout

1. Click **Replay**, select **Apply MONO10**, and press **Play**. The baseline takes twelve actions. The selected checkout finishes after eight. Scrubbing follows action count, not elapsed time.
2. Inspect a check mark in the results table. Each cell opens the browser screenshot, counts, and interaction trail. Click a candidate header to interact with the checkout at full size or switch customer profiles.
3. Click **Compare** to inspect both versions. Export the JSON or a patch against the included shop. Use `git apply --check /path/to/mono-checkout.patch` from the project root before applying. Rebuild and restart after changing the checkout.
4. Choose **Run experiment → Local presets → Start local run**. This runs five real browser suites without model calls. **History** keeps runs separate. The offline combination is a deterministic heuristic, not an inference replay.

## Recorded Nexus Auto experiment

The archived example took about 14.7 seconds on the development Mac. It includes 40 final screenshots plus a separate frame-by-frame re-execution of the baseline and selected checkout. Each of the six replayed journeys matched its original action trail, order count and amount. See [the report](example/report.json).

| Checkout | Guest | Returning | Promo | Total | Checks |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 9 | 4 | 12 | 25 | 8/8 |
| A · One page | 6 | 1 | 8 | 15 | 8/8 |
| B · Guided | 8 | 1 | 10 | 19 | 8/8 |
| C · Express | 7 | 1 | 10 | 18 | 8/8 |
| Evolved | 6 | 1 | 8 | 15 | 8/8 |

The selected design and A tied. They differ in color. Skipping a separate confirmation screen, prefilling saved details, using one full-name field and exposing promo entry reduced the combined scripted actions by 10 of 25 (40%). All designs use the same mock payment card. There is no claim about real conversion, user preference, or checkout speed.

## Reproduce the results

```sh
npm test
npm run verify
```

The first command checks scoring, the design schema and evidence integrity. The second re-runs the saved designs against the included Mono shop with fresh browser contexts and no model calls. A final negative control changes the simulated order amount in memory while leaving the discounted receipt visible. The faulty checkout must be rejected.

If the app is already running, `node scripts/run.mjs offline` starts a new local experiment. For the archived run, the independent frame capture tool was `node scripts/record.mjs afc3519d-d621-4c0f-8e2f-78c74afcf71f`. New runs record frames during execution.

## Optional live Nexus integration

Store a dedicated Fireworks Nexus key in a private, ignored `.env.local` file as `FIREWORKS_API_KEY=...` and restart. The key stays on the server. Select **Nexus Auto** in the experiment dialog to make four requests to the [Fireworks API](https://docs.fireworks.ai/nexus/apis-and-sdks). Inference consumes your allowance. The lab counts up to three Nexus experiments in local history, including the bundled experiment. This local counter is not a provider spending limit. No feedback is posted to the Signals API.

* The three parallel prompts specify distinct constraints for A, B and C. The model selects configuration values from the shared design space. The fourth prompt receives designs, pass counts, failed scenario names and measured costs. It may tie or lose. All four responses in the included run reported `deepseek-v4p1-flash-1214-ultrafast`. The server validates the fields and never executes model-generated JS during experiments.
* The runner gates the designs with independent Playwright checks. It compares the actual mock order record against the expected price, shopper, shipping address, order count and displayed receipt. It also checks invalid codes, invalid ZIPs, repeated submission, mobile overflow and address changes. Each deliberate click or fill in the three purchase paths counts once. Form focus, typing length and scrolling are outside this metric.
* The default objective minimizes the sum across those three paths. Alternative goals prioritize guest or returning-customer actions, then total actions. Exact ties favor baseline, evolved, then alphabetical order.
* The shop is a constrained demo in `public/mono`. Arbitrary repository imports, real payment processing, backend concurrency guarantees, conversion measurement and deployment are out of scope. The duplicate-submit check covers two immediate client-side submissions in one page. Mobile testing uses a 360 px viewport.

## Build notes

The local coding workflow used Codex for implementation and tests. A direct Nexus Auto coding request generated the initial scoring module. Its reviewed version in `engine/score.mjs` adds a check for the exact number of results. The development prompt and usage metadata are in `scripts/development.json`. Running `scripts/design-score.mjs` requests a new candidate in the ignored data directory and requires a key. It never replaces the reviewed source. Image Gen provided the design reference and fictional product image. The UI uses React, Vite, Geist and Lucide. Playwright drives the app in real headless browser sessions.
