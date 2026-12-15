# Hayakkom website (www.hayakkom.com)

Static site served by GitHub Pages. There is no build step and no package.json: every page is a
committed `index.html`, edited directly. `agents.md` and `llms.txt` describe the company for AI
answer engines; read `agents.md` before writing any copy.

## How pages work

- Each English page has an Arabic twin under `/ar/` (`/dental/` ↔ `/ar/dental/`). Change both.
- English pages are pre-rendered React output. `assets/app.js` re-renders `<div id="root">` on load,
  so **any static HTML you add inside `#root` disappears for visitors**. Put new static sections
  after `#root` closes, as `<section data-hk-keep="" id="…">`; the HK-KEEP block in
  `assets/hk-share.js` then shows them above the footer.
- Site-wide behaviour lives in `assets/hk-share.js`. After editing it, bump its `?v=` number in
  every page (all pages must use the same version).
- Folders such as `contact-us/`, `tours/` and `dental-care/` are redirects from old URLs. Keep them.

## Rules for content

- Hayakkom coordinates; it is not a healthcare provider, insurer, travel agency or tour operator.
  Never write that Hayakkom treats, diagnoses, operates trips or sells units. Treatment is by
  licensed medical institutions; trips, stays and transport are by registered Egyptian tourism
  companies. Every page keeps the legal footer notice (`hk-legal-foot`).
- Prices are indicative and in SAR unless stated; keep the "indicative / excluding flights" wording.
- A new or removed page must be reflected in `sitemap.xml`, `llms.txt` and `llms-full.txt`.

## Page improvements for AI answers (GEO) — Rawaj's rules

Apply these when improving or writing a page so AI assistants use it. Source: Aggarwal et al., "GEO: Generative
Engine Optimization", KDD 2024 (arXiv:2311.09735), a benchmark test, not a promise of traffic.

- Answer the visitor's question directly in the first two sentences, in plain, fluent language (EN and AR).
- Statistics: replace vague wording with a specific number where a reliable one exists. Name the source and year
  next to it and link it. Prefer official bodies and peer-reviewed research.
- Cited sources: link the source for each factual claim (visa rules, flight times, accreditation, public figures).
  Open the link and check it says what the page says.
- Expert quotes: only real, short quotes, word for word, with name, role and a link to where it was published, or
  with the person's written permission. Prefer official bodies. Quoting or naming a partner doctor or clinic needs
  Sherif's OK. Never patient testimonials.
- Never invent or round up a number, source or quote. If there is no reliable one, leave it out.
- No keyword stuffing, and a more "authoritative" tone is not a fix: neither helped much or at all in the study.
- Start with pages AI answers do not already use: in the study, top-ranked sources could lose visibility.
- All content rules above still apply: no success rates, outcome or medical claims, savings claims or guarantees.
  List every new number and quote with its source in the pull request so Sherif can check it before merging.

## Rawaj's marketing skills

Rawaj (marketing) and any session doing marketing work use the 53 skills in `.claude/skills/` from
coreyhaines31/marketingskills (MIT, `.claude/skills/MARKETING-SKILLS-LICENSE.txt`, commit 913b902), including
`marketing-council` (a simulated debate of 12 well-known marketers). Every skill reads `.agents/product-marketing.md`
first; its house rules and this file override the skills. Council output is a simulation for internal decisions: never
quote it on the site, in ads or in pitches. Outreach skills make drafts only (pilot rule). The WhatsApp Rawaj in the
worker cannot load these files; its instructions change only through an approved worker update.

## Zara's sales skills

Zara (new enquiries) and any session handling leads use the 36 sales skills in `.claude/skills/` from Anthropic's
knowledge-work-plugins `sales` plugin (Apache 2.0, `.claude/skills/SALES-SKILLS-LICENSE.txt`, commit f25a35d), e.g.
`lead-triage`, `handle-objection`, `call-prep`, `call-summary`, `draft-outreach`, `inbox-sweep`, `daily-briefing`,
`deal-signals`, `weekly-wrap`. Their "CRM" is the Hub (team storage and `partners-desk-7xk2q9/`); Hayakkom uses no
HubSpot or Salesforce. Rules above and in `.agents/product-marketing.md` override the skills: Hayakkom coordinates,
prices indicative in SAR excluding flights, no "guaranteed", no medical advice, drafts only for partner outreach (pilot
rule). The WhatsApp/website Zara in the worker and the Jotform AI agent cannot load these files; their instructions
change only through an approved update.

## Never delete without asking the owner

These are used from outside this codebase, so no page links to them and they look unused:

- The 40 redirect pages from old URLs (`contact-us/`, `tours/`, `dental-care/`, … any `index.html` that is only a
  meta refresh): old links, bookmarks and Google results still land on them.
- `runtime-service-worker.js`: removes the previous site's service worker from returning visitors' browsers.
- `sw.js`, `offline.html`, `manifest.webmanifest` and the icons: the installable app and the Google Play app
  depend on them; `play-store/` holds the store listing images.
- `3677260a11cf646412964635caf782d5.txt` (IndexNow key), `CNAME`, `.nojekyll`, `robots.txt`, `sitemap.xml`,
  `security.txt` and `.well-known/`: read by Bing, GitHub Pages and crawlers.
- `llms.txt`, `llms-full.txt`, `agents.md`, `agent-enquiry.json`: read by AI assistants.
- `.github/workflows/` (IndexNow, secret scan) and `scripts/`.

## Checks

`python3 scripts/check-site.py` checks English/Arabic twins, sitemap and llms.txt coverage, the legal
notice, broken internal links, `data-hk-keep` placement and the hk-share.js version. A hook runs it
after every page edit; fix anything it reports.

`python3 scripts/secret-scan.py` checks that no credential (API key, token, private key, password, database
connection string) is committed: everything in this repository is public. A GitHub Action runs it on every push.
Only public browser IDs belong in the site (Google Ads ID, Jotform IDs, the IndexNow key).

`python3 scripts/build-search-index.py` rebuilds `assets/search-index.json`, which feeds the site search (HK-SEARCH in
`assets/hk-share.js`). Run it after adding or editing pages. `/ru/` and `/uk/` are single-language market pages (no Arabic twin).
