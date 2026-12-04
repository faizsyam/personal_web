# Agent readiness: how it works and how to keep it working

The site is readable, citable and queryable by AI agents and AI search engines (ChatGPT, Claude, Perplexity, Gemini). Every machine-readable output is generated at build time from the same content as the visible site. Nothing is maintained by hand.

The audit and the decisions behind this are in [AGENT_READINESS_PLAN.md](AGENT_READINESS_PLAN.md).

---

## What is published

| URL | What | Built from |
|---|---|---|
| `/` | The React app, plus a static semantic HTML version of the whole page in the initial HTML (about 5,300 words without JavaScript), meta tags and one JSON-LD graph | `src/agent/snapshot.ts`, `head.ts`, `jsonld.ts` |
| `/agents` | "For AI agents" page: resources, usage, design choices, coming soon | `src/agent/agentsPage.ts` |
| `/robots.txt` | Allows everyone and names 11 AI crawlers; points to the sitemap | `src/agent/crawl.ts` |
| `/sitemap.xml` | `/` and `/agents`, with `lastmod` from git history | `src/agent/crawl.ts` |
| `/llms.txt`, `/llms-full.txt` | llmstxt.org index, and all content in one file | `src/agent/llms.ts` |
| `/*.md` | Markdown twins: `/index.md`, `/about.md`, `/projects.md`, `/writing.md`, `/contact.md`, `/agents.md`, `/projects/<id>.md`, `/writing/<slug>.md` | `src/agent/markdown.ts` |
| `/api/profile.json`, `/api/projects.json`, `/api/posts.json` | Read-only JSON API | `src/agent/api.ts` |
| `/openapi.json` | OpenAPI 3.1 for the API | `src/agent/openapi.ts` |
| `/.well-known/agent.json` (and `agent-card.json`) | A2A-style agent card | `src/agent/agentCard.ts` |

**Content sources:**
- **`src/data/sections/*.json`** is the site's copy.
- **`src/data/sections/citable.json`** holds the "who I am" sentence, the question-style About answers and the project summaries. It appears only in the machine-readable outputs.
- **`src/data/profile.ts`** holds the profile facts and the site URL.

**How it is built:** `scripts/vite-agent-readiness.ts` is a Vite plugin. It injects the snapshot, meta tags and JSON-LD into the HTML, emits every file above into `dist/`, and serves them from `npm run dev` and `npm run preview`.

**How it is checked:** `scripts/check-agent-readiness.ts` runs after every `npm run build`, on Vercel too. It fails the build if:
- any file in `dist/` stops matching the content;
- `llms.txt`, the sitemap, the snapshot, the JSON-LD or the API is missing a project or post;
- the JSON-LD is invalid or has a broken `@id` link;
- `openapi.json` is invalid, or the API files don't match its schemas.

---

## How to add or change content

### Add a post
1. Add an entry to `src/data/sections/writings.json`. Set `date` in the `"Mon D, YYYY"` format the other posts use, and set `link` to the Medium URL, `topicTag`, `framing`, `excerpt` and `imagePath`.
2. Run `npm run build`.

That's all. The post appears in the site, the snapshot, JSON-LD (a `BlogPosting` with an ISO date), `/writing.md`, `/writing/<slug>.md`, `llms.txt`, `llms-full.txt` and `/api/posts.json`. The slug comes from the Medium URL.

### Add a project
1. Add an entry to `src/data/sections/projects.json`. Use the same shape as the others: `id`, `name`, `subtitle`, `description`, `context`, `challenge`, `depthTradeoff`, `stack`, `link`, `imagePath`, `status` and `type`.
2. Add a summary under the same `id` in `src/data/sections/citable.json` → `projectSummaries`. The summary is one paragraph covering what it is, the problem, the stack and the results (with numbers if you have them). The build only warns if it's missing.
3. Run `npm run build`.

If `link` is a GitHub, GitLab or Bitbucket URL, the project becomes `SoftwareSourceCode` with `codeRepository`; otherwise it becomes `CreativeWork`.

### Change a profile fact
- **Name, socials, location, roles:** edit the section JSON (`hero.json`, `contact.json`, `background.json`). `profile.ts` reads them from there.
- **Job title, Medium URL, site URL:** edit `src/data/profile.ts`.
- **The "who I am" sentence and the About answers:** edit `citable.json`.

### Add a new HTML page
1. Add a `PageMeta`.
2. Add it to `PAGES` in `scripts/vite-agent-readiness.ts`.
3. Give it an HTML entry under `build.rollupOptions.input` in `vite.config.ts`.
4. Add a `transformIndexHtml` branch.

`/agents` is the worked example.

### If the build fails at `[check:agents]`
Read the listed problems. The usual cause is a content edit that broke a convention, such as a date in a new format or a summary keyed to a wrong project id. Don't edit files in `dist/`: the check compares them to the content, so a hand edit always fails.

---

## Facts still marked TODO

These are left out of every output rather than guessed. Add them to `PROFILE.sameAs` in `src/data/profile.ts` when you have them:

- [ ] X / Twitter profile URL
- [ ] Google Scholar profile URL
- [ ] Hugging Face profile URL
- [ ] Kaggle profile URL
- [ ] ORCID iD
- [ ] Result metrics for Avalon, TSurvey AI Copilot, MIRA, CIAMIC, Visual Analytics and Neurovis (for their `citable.json` summaries)
- [ ] Optional: the full text of your Medium posts, if you want `/writing/<slug>.md` to carry more than the summary

---

## Monthly checklist

**1. Ask the assistants.** Ask each one, in a fresh chat with web search on where it's available:
- "Who is Faizuddarain Syam?"
- "What has Faiz Syam built?"
- "What does Faizuddarain Syam write about?"

Ask ChatGPT (search on), Claude (web search on), Perplexity, and Gemini or Google AI Overviews. For each answer, note whether:
- [ ] the title, employer and location are correct;
- [ ] it cites `faizsyam.vercel.app`, `/llms.txt`, a `.md` page or a Medium post;
- [ ] it invents anything. If so, the matching fact is probably missing or unclear in `citable.json`.

**2. Check the server logs for AI user agents.** In the Vercel dashboard, open the project, then Logs. Filter on user agent for:
- crawlers: `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `Claude-SearchBot`, `PerplexityBot`, `CCBot`, `Applebot`;
- user-triggered fetchers: `ChatGPT-User`, `Claude-User`, `Perplexity-User`.

Check that:
- [ ] they get 200s, not 4xx/5xx;
- [ ] they request `/llms.txt`, the `.md` twins and `/api/*.json`, not only `/`;
- [ ] none of them is getting blocked by a firewall or bot rule.

**3. Check search engines.**
- [ ] Google Search Console: sitemap fetched, `/` and `/agents` indexed.
- [ ] Rich Results Test on `/` parses the Person, ProfilePage and FAQPage without errors.
- [ ] Bing Webmaster Tools: sitemap submitted. ChatGPT search draws partly on Bing's index.

**4. Housekeeping.**
- [ ] `npm run build` passes locally.
- [ ] Any TODO above that you can now fill in.
- [ ] If you published a post on Medium, add it to `writings.json` and redeploy.
