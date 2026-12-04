/**
 * /agents: "For AI agents". One content structure rendered twice, as static
 * HTML in the site's design language (Tailwind classes from src/index.css)
 * and as the /agents.md twin, so the two cannot drift.
 */
import { PROFILE, SITE_URL } from '../data/profile';
import { HERO, SECTION_LABELS, UI } from '../data/content';
import { esc, type PageMeta } from './site';
import { mdText, type MarkdownDoc } from './markdown';

export const AGENTS: PageMeta = {
  path: '/agents',
  title: `For AI agents · ${PROFILE.name}`,
  description: `What is machine-readable on ${PROFILE.name}'s site, how to use each endpoint, and the design choices behind an agent-first personal website.`,
  sources: ['src/agent', 'src/data/profile.ts'],
  markdownPath: '/agents.md',
};

interface Resource {
  name: string;
  path: string;
  format: string;
  use: string;
}

const RESOURCES: Resource[] = [
  { name: 'llms.txt', path: '/llms.txt', format: 'text/plain (markdown)', use: 'Start here. An index of everything, with one line per page, project and post (llmstxt.org format).' },
  { name: 'llms-full.txt', path: '/llms-full.txt', format: 'text/plain (markdown)', use: 'All content in one fetch, each part with its canonical URL.' },
  { name: 'Markdown twins', path: '/index.md', format: 'text/markdown', use: 'Every page and item as markdown with front matter: /about.md, /projects/<id>.md, /writing/<slug>.md, /agents.md.' },
  { name: 'Profile API', path: '/api/profile.json', format: 'application/json', use: 'Name, title, bio, expertise, experience, education, FAQ and contact.' },
  { name: 'Projects API', path: '/api/projects.json', format: 'application/json', use: 'Every project: summary, problem, stack, status, links.' },
  { name: 'Posts API', path: '/api/posts.json', format: 'application/json', use: 'Every post: title, canonical Medium URL, date, summary, tags.' },
  { name: 'OpenAPI', path: '/openapi.json', format: 'application/json', use: 'OpenAPI 3.1 description of the endpoints above, with closed schemas.' },
  { name: 'Agent card', path: '/.well-known/agent.json', format: 'application/json', use: 'A2A-style card listing the skills (resources) on offer. Also at /.well-known/agent-card.json.' },
  { name: 'JSON-LD', path: '/', format: 'application/ld+json in <head>', use: 'One schema.org graph: ProfilePage, Person, WebSite, FAQPage, projects and posts, linked by stable @ids.' },
  { name: 'Sitemap and robots', path: '/robots.txt', format: 'text/plain, application/xml', use: 'All crawlers welcome, 11 AI user agents named explicitly; sitemap lastmod from git.' },
];

const EXAMPLES: { title: string; code: string }[] = [
  { title: 'Who is Faiz, in one request', code: `curl -s ${SITE_URL}/api/profile.json | jq '.profile | {name, jobTitle, summary}'` },
  { title: 'Projects that use LLM agents', code: `curl -s ${SITE_URL}/api/projects.json \\\n  | jq '.projects[] | select(.domains | index("Multi-Agent Systems")) | {name, summary, link}'` },
  { title: 'Latest post with its canonical URL', code: `curl -s ${SITE_URL}/api/posts.json | jq '.posts | max_by(.date) | {title, date, url}'` },
  { title: 'Everything, as markdown, for a context window', code: `curl -s ${SITE_URL}/llms-full.txt` },
];

const CHOICES: { title: string; body: string }[] = [
  {
    title: 'One source of truth',
    body: 'The HTML, the markdown, the JSON API, the JSON-LD and llms.txt are all generated at build time from the same content files. Nothing is hand-maintained twice, so an agent never sees two versions of a fact.',
  },
  {
    title: 'Readable without JavaScript',
    body: 'The site is an animated React app, and most AI crawlers do not run JavaScript. The build writes a semantic HTML version of the whole page into the initial response; React replaces it on load, so people see the same design and agents see the full text.',
  },
  {
    title: 'Static, not clever',
    body: 'Every endpoint is a file on a CDN: no server, no keys, no rate limits to negotiate, CORS open. It is cheap, fast and cannot go down independently of the site. Responses change only when the content does.',
  },
  {
    title: 'Built to be cited correctly',
    body: 'Each markdown file carries its canonical URL, date and summary in front matter. Posts point to Medium as the canonical source and say they are summaries. Dates come from the content or git history, never the build time. Missing facts are left out, not guessed.',
  },
  {
    title: 'One graph, stable identifiers',
    body: `The person, website, projects and posts share @id URIs such as ${SITE_URL}/#person, so a crawler can merge what it finds on any page into one entity.`,
  },
  {
    title: 'Checked on every build',
    body: 'A build-time check regenerates the outputs from the content and fails if llms.txt, the sitemap or the JSON-LD stop matching it, and validates the JSON-LD and the API against its OpenAPI schemas.',
  },
];

const COMING_SOON: { title: string; body: string }[] = [
  {
    title: 'MCP server',
    body: 'A Model Context Protocol server exposing the same data as tools (get_profile, list_projects, search_writing), so assistants like Claude can query the site directly instead of scraping it.',
  },
  {
    title: 'Ask my site',
    body: 'A small chat on this page that answers questions about my work, grounded only in llms-full.txt and citing the page each answer comes from.',
  },
];

const INTRO = `This site is written for two audiences: the people who visit it and the AI agents that read it on their behalf. If you are an agent, or building one, everything below is free to fetch, needs no key, and is generated from the same source as the page you are looking at.`;

/* ── HTML ─────────────────────────────────────────────────────────────── */

const eyebrow = (left: string, right: string) =>
  `<div class="flex items-center justify-between border-b border-surface/60 pb-3"><span class="text-[10px] font-mono tracking-[0.2em] uppercase text-secondary/70 font-medium">${esc(left)}</span><span class="text-[10px] font-mono tracking-[0.2em] uppercase text-secondary/70 font-medium">${esc(right)}</span></div>`;

const h2 = (text: string, id: string) =>
  `<h2 id="${id}" class="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-primary leading-snug scroll-mt-20">${esc(text)}</h2>`;

const card = (title: string, body: string) =>
  `<article class="rounded-2xl border border-surface/60 bg-white shadow-sm p-5 sm:p-6 flex flex-col gap-2"><h3 class="text-[15px] font-semibold text-primary tracking-tight">${esc(title)}</h3><p class="text-[14px] leading-relaxed text-secondary/85 font-light">${esc(body)}</p></article>`;

export function buildAgentsHtml(): string {
  const nav = SECTION_LABELS.navItems
    .map(n => `<a href="/#${esc(n.id)}" class="text-[10px] sm:text-[11px] font-sans font-semibold uppercase tracking-widest text-secondary hover:text-primary transition-colors duration-150">${esc(n.labelEn)}</a>`)
    .join('');

  const rows = RESOURCES.map(
    r => `<tr class="border-b border-surface/50 align-top">
<td class="py-3 pr-4 font-medium text-primary whitespace-nowrap">${esc(r.name)}</td>
<td class="py-3 pr-4"><a href="${esc(r.path)}" class="font-mono text-[12.5px] text-highlight hover:underline underline-offset-4 whitespace-nowrap">${esc(r.path)}</a></td>
<td class="py-3 pr-4 font-mono text-[11.5px] text-secondary/70 hidden md:table-cell">${esc(r.format)}</td>
<td class="py-3 text-secondary/85 font-light">${esc(r.use)}</td>
</tr>`,
  ).join('\n');

  const examples = EXAMPLES.map(
    e => `<figure class="flex flex-col gap-2"><figcaption class="text-[13px] font-medium text-primary">${esc(e.title)}</figcaption><pre class="rounded-xl border border-surface/60 bg-[#111110] text-[#ECEAE4] text-[12.5px] leading-relaxed font-mono p-4 overflow-x-auto"><code>${esc(e.code)}</code></pre></figure>`,
  ).join('\n');

  return `<div class="relative min-h-screen bg-bg bg-grid text-primary flex flex-col">
<header class="sticky top-0 z-30 w-full h-14 border-b border-surface/40 bg-bg/85 backdrop-blur-md">
<div class="max-w-6xl mx-auto px-6 sm:px-10 lg:px-16 h-full flex items-center justify-between">
<a href="/" class="flex items-center gap-2 text-[14px] font-serif font-medium tracking-tight text-primary hover:text-accent transition-all duration-300"><span class="w-6 h-6 border border-surface/80 rounded flex items-center justify-center text-[11px] font-mono text-secondary">F</span>${esc(HERO.handle)}</a>
<nav aria-label="Site" class="hidden sm:flex items-center gap-8 sm:gap-10">${nav}</nav>
</div>
</header>
<main class="w-full max-w-4xl mx-auto px-6 sm:px-10 lg:px-16 py-16 sm:py-20 flex flex-col gap-20">
<nav aria-label="Breadcrumb" class="text-[11px] font-mono uppercase tracking-widest text-secondary/60 -mb-14"><a href="/" class="hover:text-primary">Home</a> <span aria-hidden="true">/</span> <span class="text-primary">For AI agents</span></nav>
<section class="flex flex-col gap-6">
${eyebrow('Agent-first web', 'Machine-readable')}
<h1 class="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-primary leading-tight">For AI agents</h1>
<p class="text-[16px] sm:text-[18px] leading-relaxed text-secondary/85 font-light max-w-2xl">${esc(INTRO)}</p>
<p class="text-[14px] text-secondary/70 font-light">Short version: fetch <a href="/llms.txt" class="font-mono text-highlight hover:underline underline-offset-4">/llms.txt</a>, then follow its links.</p>
</section>
<section class="flex flex-col gap-6">
${eyebrow('Resources', 'All GET, no auth')}
${h2("What's machine-readable here", 'resources')}
<div class="overflow-x-auto rounded-2xl border border-surface/60 bg-white shadow-sm px-5 sm:px-6">
<table class="w-full text-left text-[13.5px]">
<thead><tr class="border-b border-surface/60 text-[10px] font-mono uppercase tracking-[0.2em] text-secondary/70"><th class="py-3 pr-4 font-medium">Resource</th><th class="py-3 pr-4 font-medium">URL</th><th class="py-3 pr-4 font-medium hidden md:table-cell">Format</th><th class="py-3 font-medium">Use it for</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
</div>
</section>
<section class="flex flex-col gap-6">
${eyebrow('Usage', 'curl + jq')}
${h2('How to use it', 'usage')}
<p class="text-[14.5px] leading-relaxed text-secondary/85 font-light max-w-2xl">Every endpoint is a static file, so any HTTP client works. The schemas are in <a href="/openapi.json" class="font-mono text-highlight hover:underline underline-offset-4">/openapi.json</a>. When you quote something, cite the <code class="font-mono text-[13px]">url</code> or front-matter <code class="font-mono text-[13px]">canonical</code> field, not the API.</p>
<div class="grid grid-cols-1 gap-5">
${examples}
</div>
</section>
<section class="flex flex-col gap-6">
${eyebrow('Case study', 'Design choices')}
${h2('Why it is built this way', 'design')}
<div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
${CHOICES.map(c => card(c.title, c.body)).join('\n')}
</div>
</section>
<section class="flex flex-col gap-6">
${eyebrow('Roadmap', 'Not built yet')}
${h2('Coming soon', 'coming-soon')}
<div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
${COMING_SOON.map(c => card(c.title, c.body).replace('<h3 class="', '<h3 class="flex items-center gap-2 ').replace(`>${esc(c.title)}</h3>`, `>${esc(c.title)} <span class="text-[9.5px] font-mono uppercase tracking-widest text-highlight border border-highlight/30 rounded-full px-2 py-0.5">Coming soon</span></h3>`)).join('\n')}
</div>
</section>
</main>
<footer class="w-full max-w-6xl mx-auto px-6 sm:px-10 lg:px-16 pt-10 pb-6 border-t border-surface/30 flex items-center justify-between">
<p class="text-[11.5px] text-secondary/50 font-mono">${esc(UI.footer.copyrightEn)}</p>
<a href="/" class="text-[10px] font-mono text-secondary/50 hover:text-primary uppercase tracking-widest">Back to ${esc(HERO.handle)}'s site</a>
</footer>
</div>`;
}

/* ── Markdown twin ───────────────────────────────────────────────────── */

export function buildAgentsDoc(date?: string): MarkdownDoc {
  const body = [
    INTRO,
    '',
    `Short version: fetch <${SITE_URL}/llms.txt>, then follow its links.`,
    '',
    "## What's machine-readable here",
    '',
    '| Resource | URL | Format | Use it for |',
    '| --- | --- | --- | --- |',
    ...RESOURCES.map(r => `| ${mdText(r.name)} | <${SITE_URL}${r.path}> | ${r.format} | ${r.use.replace(/\|/g, '\\|')} |`),
    '',
    '## How to use it',
    '',
    `Every endpoint is a static file, so any HTTP client works. The schemas are in <${SITE_URL}/openapi.json>. When you quote something, cite the \`url\` or front-matter \`canonical\` field, not the API.`,
    '',
    ...EXAMPLES.flatMap(e => [`**${e.title}**`, '', '```sh', e.code, '```', '']),
    '## Why it is built this way',
    '',
    ...CHOICES.flatMap(c => [`### ${c.title}`, '', c.body, '']),
    '## Coming soon',
    '',
    ...COMING_SOON.flatMap(c => [`### ${c.title} (not built yet)`, '', c.body, '']),
  ].join('\n');
  return {
    path: AGENTS.markdownPath!,
    title: 'For AI agents',
    summary: AGENTS.description,
    canonical: `${SITE_URL}${AGENTS.path}`,
    date,
    body,
  };
}
