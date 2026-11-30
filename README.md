# skylershuman.com

Source for the consulting site at skylershuman.com. Astro builds a static landing page with one small browser script for Navigation Timing. No client-side framework, analytics, or benchmark requests.

## Landing page

```sh
pnpm dev             # http://localhost:4321
pnpm build           # static output in dist/
pnpm exec playwright install chromium
pnpm test            # Chromium acceptance tests
```

The page measures from navigation start to `loadEventStart`, matching the [Chrome UX Report onLoad benchmark](https://httparchive.org/reports/chrome-ux-report?start=2026_10_01#cruxOl) that HTTP Archive publishes: real Chrome users' loads, aggregated per origin. The viewport width at load selects the mobile sample at 600 CSS pixels or less and the desktop sample above that. The layout responds to resizing and lets the comparison wrap instead of scrolling sideways.

`src/data/benchmark.json` pins October 2026. Each `bins` pair is a bin's lower bound in milliseconds and its published [histogram volume](https://cdn.httparchive.org/v1/static/reports/2026_10_01/cruxOl.json); the report spreads each source bin evenly across 100 ms pieces, and the pinned data sums each run of equal pieces back into its source bin (200 ms bins to 3 s, 500 ms to 10 s, then 5 s and 10 s bins). Only bins whose lower bound exceeds the unrounded timing count as slower, so the displayed whole percent is a conservative lower bound. The multiplier is the largest whole factor that stays under the client's median load; factors below 2× are omitted. Medians are interpolated from the published cumulative shares and also start the countdown.

## Deploy

On pushes to `main`, GitHub Actions deploys Astro’s `dist/` to a Cloudflare Workers Static Assets site after the quality checks and tests pass. Pushes to `feature/load-time-landing` deploy the same build to a separate `skylershuman-preview` Worker on `workers.dev` for speed testing. Pull request events run checks without deploying. `wrangler.toml` serves both deployments directly from static files, with no Worker script.

Before the first deploy:

1. Make sure `skylershuman.com` is an active zone in the target Cloudflare account. The Worker custom domain manages DNS and TLS for that hostname; resolve any conflicting DNS record or existing custom domain before cutover.
2. In GitHub **Settings → Secrets and variables → Actions**, set the `CLOUDFLARE_ACCOUNT_ID` repository variable and the `CLOUDFLARE_API_TOKEN` repository secret. Use Cloudflare’s **Edit Cloudflare Workers** token template, scoped to the target account and zone.
3. Merge to `main` and check the deploy step in the `quality` workflow.

## Quality gate

```sh
pnpm install
pnpm quality          # biome ci + comment gate + size budget (what CI runs)
pnpm quality:selftest # checks gate fixtures and Pi review behavior
lefthook install      # fast checks on commit, full gate on push
```

Rules and the review standard: `docs/code-style.md`. Decisions: `docs/decisions/`.

## Layout

```
src/pages/        routes; compose layouts and components; I/O happens only in frontmatter
src/layouts/      the Page layout
src/components/   pure: props in, HTML out; scoped styles live here
src/content/      Markdown you write (collections)
src/data/         typed content data (nav, services, site)
src/lib/          pure functions + tests; the only place that wraps astro:content
wrangler.toml     Cloudflare Workers Static Assets configuration
quality/          GritQL rules, fixtures, budget
scripts/          the gate
docs/             code style, decisions
```

## Workflow

Start feature work with `/skill:feature` in Pi. Stage-specific instructions live in `AGENTS/` and are read on demand. In a trusted Pi session, run `/review` to walk the committed PR diff before you squash-merge it. The review stays in Pi; GitHub does not enforce it. AI-assisted commits carry `Assisted-by: <model>`.
