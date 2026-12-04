# Agent-Readiness Plan

Phase 0 audit of `faizuddarain-syam`, done 2026-12-04. **Status: all phases implemented on `feat/agent-readiness`. See [AGENT_READINESS.md](AGENT_READINESS.md) for how it works and how to maintain it.**

---

## 1. Findings

### Stack and deploy target
| Area | Finding |
|---|---|
| Framework | React 19 SPA, Vite 6, TypeScript, Tailwind v4. No router, no SSR/SSG. |
| Deploy | Vercel. `vercel.json` sets `vite build`, output `dist/`, `framework: null`, and no headers, rewrites or `cleanUrls`. |
| Routing | One URL (`/`). Sections are `#about #work #projects #writing #contact`. Projects, work/education items, writings and the intro article open as **modals**, so they have no URL of their own. |
| Content source | JSON files in `src/data/sections/*.json`, loaded by `src/data/content.ts`. Everything is bilingual (`{en,id}` or `xxxEn/xxxId`). |
| Writing | The 5 posts live on **Medium** (`faizsyam.medium.com`). The repo holds only title, framing, excerpt, topic, date (`"Sep 21, 2026"` format) and link. The full post text is not in the repo. |
| Build-time hooks | `vite.config.ts` already has a custom plugin (`imageListPlugin`). `tsx` is already a devDependency, so build scripts need no new tooling. |

### Existing SEO
| Item | Status |
|---|---|
| `<title>` | `Faizuddarain Syam (Faiz)` (static in `index.html`) |
| `<html lang>` | `en`, static. It is not updated when the visitor switches to ID. |
| Meta description, canonical, Open Graph, Twitter | **None** |
| robots.txt, sitemap.xml, RSS | **None** |
| JSON-LD | **None** |
| Favicon | **None** |

### Crawlability (most important finding)
`npm run build` → `dist/index.html` contains **zero content**: only `<div id="root"></div>` and a 478 kB JS bundle. Anything that does not run JavaScript sees no text at all, and that includes GPTBot, ClaudeBot, PerplexityBot, CCBot and most "fetch this URL" agent tools. On top of that, `main.tsx` renders `LoadingScreen` first and mounts `<App/>` only after it finishes preloading images.

### Semantic HTML (in the rendered SPA)
- **No `<h1>`** anywhere in `App.tsx`. The only `h1` is in `ErrorBoundary`.
- There are 6 `h2`, 1 `h3`, 1 `main`, 1 `nav`, 1 `footer`, 6 `section`, and 0 `article`/`header`.
- Navigation uses `<button onClick={scrollTo}>`, not `<a href="#…">`, so there are no real anchor links.
- 11 `<img>` in `App.tsx` have `alt=""`. That is fine for decorative banners, but not for project thumbnails, org logos or the writing images. The modals and `PortraitReveal` do have alt text.

### Where personal facts live today (scattered)
| Fact | Location |
|---|---|
| Name, handle, location, one-liner, tags, socials | `src/data/sections/hero.json` |
| Bio paragraphs | `intro.json`, `intro-article.json` |
| Contact links | `contact.json` (repeats the socials from `hero.json`) |
| Email | `contact.json`, `hero.json`, **and hardcoded in `App.tsx`** (`handleEmailClick`) |
| Medium profile URL | **hardcoded in `App.tsx`** (~line 1036) |
| Work and education history | `background.json` (4 jobs, 2 degrees, 3 credentials) |
| Projects | `projects.json` (9; repo links for some, Google Drive links for academic ones) |
| Page title, AI Studio description | `index.html`, `metadata.json` |

### Pre-existing bugs noticed (not caused by this work)
1. `contact.json` has keys `"leadEn:"` and `"leadId:"`, with a stray colon. `App.tsx` reads `CONTACT['leadEn:']` for **both** languages, so ID visitors see the English lead.
2. `App.tsx` defines a local `getStatusStyle` that shadows the one imported from `lib/styles.ts`.
3. `README.md`, `.env.example` and `metadata.json` describe a Gemini/AI Studio setup that the code doesn't use.

### Facts available vs. missing
| Field | Value in repo | Status |
|---|---|---|
| Full name | Faizuddarain Syam | ✅ |
| Alternate names | Faiz; handles `faizsyam`, `faizuddarains` | ✅ |
| Job title | AI/ML Engineer (your choice; the repo also says "Data Scientist and AI Engineer" and "Machine Learning Engineer") | ✅ |
| Short bio | hero `oneLiner` + `tagline` | ✅ |
| Long bio | `intro.json` paragraphs | ✅ |
| Location | Jakarta, Indonesia · Remote available | ✅ |
| Skills / knowsAbout | profile tags, project stacks, `background.json` skills | ✅ (derived) |
| worksFor | PT Kreasi Media Asia (Insignia), Jan 2026–present | ✅ |
| alumniOf | TU/e (MSc Data Science in Engineering), ITS (BSc Informatics Engineering) | ✅ |
| sameAs | LinkedIn, GitHub, Instagram, Medium | ✅ |
| X/Twitter, Google Scholar, Hugging Face, Kaggle, ORCID | — | **TODO** (I won't invent these) |
| Site URL | https://faizsyam.vercel.app (from you) | ✅ |
| Profile image | `/images/profile_1.webp` | ✅ |
| Medium RSS feed | `https://faizsyam.medium.com/feed` (follows Medium's standard pattern; I'll confirm it returns 200) | ✅ probably |

---

## 2. Approach

**One build-time generator, wired into Vite. No new framework and no SSR rewrite of `App.tsx`.**

```
src/data/profile.ts ─┐
src/data/sections/*.json ─┼─► src/agent/  (pure functions: build JSON-LD, markdown, llms.txt,
                     │                     sitemap, API JSON, OpenAPI, agent card, static HTML)
                     │
vite.config.ts: agentReadinessPlugin()
   ├─ dev:   configureServer middleware serves every generated file (so `npm run dev` previews them)
   ├─ build: generateBundle → emitFile for each generated file into dist/
   └─ transformIndexHtml → injects <head> meta + JSON-LD + static content into #root
```

### Crawlable content without changing the visuals (recommended: **Option A**)
- **A. Static semantic snapshot (recommended).** At build time, render a plain semantic HTML version of the page (h1, sections, articles, real links, alt text) into `<div id="root">`, generated from the same data. When JS loads, React's `createRoot` replaces it, as it already does today. To make sure people never see it, the snapshot sits under a static first-paint cover that matches `LoadingScreen`'s background, so JS users see what they see now. Crawlers and no-JS agents get the full text. The risk is low and nothing in `App.tsx` needs to be SSR-safe (three.js, GSAP, canvas, `localStorage`).
- **B. True SSR/hydration of `App.tsx`.** Prerender `<App/>` with `react-dom/server` and hydrate. This needs browser-API guards in about 8 components, a redesign of the `LoadingScreen` gate, and careful handling of motion's `initial` opacity-0 states, which would otherwise prerender invisible text. The risk of visual and hydration regressions is high.

### Pages
| URL | What | Markdown twin |
|---|---|---|
| `/` | Existing SPA + static snapshot + JSON-LD (ProfilePage, Person, WebSite, ItemList of projects and posts) | `/index.md` |
| `/agents` | **New** static page, "For AI agents", styled with the site's Tailwind tokens and fonts | `/agents.md` |
| project / post detail | **See question 3** | `/projects/<id>.md`, `/writing/<id>.md` |

Section twins `/about.md`, `/projects.md` and `/writing.md` are also generated for llms.txt to point to.

### Posts live on Medium
- `BlogPosting` JSON-LD uses `url` = the Medium URL, and `author` is linked to `#person`. `datePublished` is parsed from the existing date strings. `dateModified` is not in the data, so it is omitted rather than guessed.
- `.md` twins contain the excerpt plus "Full article: <Medium link>". The full text is not in the repo, and copying it in is your call.
- **No RSS feed of our own.** Medium already provides one. I'll add `<link rel="alternate" type="application/rss+xml">` pointing to it.

### Bilingual
Machine-readable outputs (JSON-LD, llms.txt, .md, API) use **English** with `inLanguage: "en"`. The API JSON also carries the `id` (Indonesian) strings. There's no hreflang, because both languages share one URL.

---

## 3. Files to create / change

### Phase 1: single source of truth
- **create** `src/data/profile.ts`: typed profile (name, alternateName, jobTitle, bios, location, knowsAbout, sameAs, email, siteUrl, image, worksFor/alumniOf derived from `BACKGROUND`), with `TODO` markers for missing facts.
- **change** `hero.json`/`contact.json` consumers in `App.tsx`: the hardcoded email and Medium URL read from `profile`. The socials keep their existing JSON shape, styling classes included.
- **change** `contact.json`: fix the `"leadEn:"`/`"leadId:"` keys and the ID lead bug (only if you approve, see question 5).

### Phase 2: crawlability
- **create** `src/agent/` (`site.ts`, `jsonld.ts`, `markdown.ts`, `llms.ts`, `sitemap.ts`, `api.ts`, `openapi.ts`, `agentCard.ts`, `staticHtml.ts`), all pure, typed and unit-testable.
- **create** `scripts/vite-agent-readiness.ts`: the Vite plugin, imported by `vite.config.ts` the same way as `imageListPlugin`.
- **change** `vite.config.ts`: register the plugin and add `agents/index.html` as a second Rollup input.
- **change** `index.html`: placeholders for the head meta and the snapshot, plus the first-paint cover style.
- **change** `App.tsx`, markup only and no visual change:
  - the hero name element becomes `<h1>` with the same classes;
  - nav and CTA `<button>`s become `<a href="#id">` with `preventDefault` + `scrollTo`, same classes;
  - meaningful `alt` text on the project, writing and logo images;
  - `article` wrappers for project and writing cards, keeping the class lists `useGsapScroll` depends on.
- **change** `useLanguage.ts`: keep `<html lang>` in sync with the toggle.
- **generated** `robots.txt` (allow all + the 11 named AI bots + Sitemap), `sitemap.xml` (lastmod = git last-commit date of the source JSON for each page).
- **change** `vercel.json`: `cleanUrls`, plus `Content-Type` headers for `.md` (`text/markdown; charset=utf-8`), `llms*.txt` and `.well-known/*`.

### Phase 3: JSON-LD
One `@graph` per page with `#person`, `#website`, `#profilepage`, projects (`SoftwareSourceCode` when `link` is a code repo, otherwise `CreativeWork`), posts (`BlogPosting`), and `BreadcrumbList` on `/agents`.

### Phase 4: LLM-native files
Generated `llms.txt`, `llms-full.txt`, all `.md` twins, and `<link rel="alternate" type="text/markdown">` in each HTML head.

### Phase 5: content written to be cited (**diff only, for your approval**)
- A one-sentence "who I am" statement at the top of the home page. The first proposal will reuse your existing wording.
- Question-style About subsections ("What does Faiz work on?" …). These go into the **static snapshot and the .md/llms files first**. Adding them visibly to the SPA is optional, see question 4.
- A first-paragraph rewrite per project (what / problem / stack / results), proposed as a JSON diff.
- An FAQ and `FAQPage` schema, only if you want them.

### Phase 6: agent showcase
- Generated `/api/profile.json`, `/api/projects.json`, `/api/posts.json`, `/openapi.json` (3.1).
- Generated `/.well-known/agent.json`. The current A2A spec names the file `/.well-known/agent-card.json`, so I propose emitting **both** from the same object.
- **create** `agents/index.html` + `src/pages/AgentsPage.tsx` (or a static template). It includes a footer link from the home page and the "Coming soon: MCP server · Ask my site" section.

### Phase 7: verify
- **create** `scripts/check-agent-readiness.ts`, run as part of `npm run build` (or a new `npm run check:agents`). It rebuilds the expected outputs from the data and fails if `dist/llms.txt`, `sitemap.xml` or the JSON-LD drift from them. It also parses every JSON-LD block and checks required fields, and validates `openapi.json` structurally. No heavy validator dependency, unless you're fine with `@apidevtools/swagger-parser` as a devDependency.
- A curl checklist against `npm run preview`.

### Workflow
Work happens on branch `feat/agent-readiness`, with one commit per phase, and nothing is pushed until you say so.

---

## 4. Decisions (answered 2026-12-04)
- **Crawlability:** Option A, the static semantic snapshot.
- **Site URL:** `https://faizsyam.vercel.app` (stored once in `profile.ts`).
- **jobTitle:** `AI/ML Engineer`.
- **Detail pages:** keep the modals. Items get `#project-<id>` / `#writing-<id>` anchors, `.md` twins and API entries. No new detail HTML pages.

## 5. Still open (defaults I'll use unless you say otherwise)
4. **Phase 5 visible copy.** Default: only in the crawler and agent outputs (snapshot, .md, llms). Adding them to the visible SPA is proposed as a diff later.
5. **`contact.json` bug.** Default: fix the `"leadEn:"` key and show the ID lead to ID visitors.
6. **Missing profile URLs** (X, Google Scholar, Hugging Face, Kaggle). Default: leave them as TODO.
7. **`/agents` page language.** Default: English only.
