/**
 * Build-time check: fails (exit 1) if what is in dist/ no longer matches the
 * content, or if any machine-readable output is malformed.
 *
 *   npm run build            runs it after `vite build`
 *   npm run check:agents     runs it on an existing dist/
 *
 * It regenerates every output from src/data with the same generators the
 * Vite plugin uses and compares byte for byte, then checks coverage (every
 * project and post is in llms.txt, the snapshot, the JSON-LD and the API),
 * validates the JSON-LD graphs, validates /openapi.json and validates the
 * API files against it.
 */
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { generateFiles, pageLastmod, PAGES } from './vite-agent-readiness';
import { HOME, absUrl } from '../src/agent/site';
import { AGENTS } from '../src/agent/agentsPage';
import { AI_USER_AGENTS } from '../src/agent/crawl';
import { buildHomeGraph, buildSubPageGraph, projectId, writingId } from '../src/agent/jsonld';
import { extractJsonLd, validateJsonLd } from '../src/agent/validateJsonLd';
import { validateAgainst, validateOpenApiDoc } from '../src/agent/validateSchema';
import { projectDocPath, writingDocPath } from '../src/agent/markdown';
import { PROJECTS, WRITINGS, CITABLE } from '../src/data/content';

const DIST = resolve(process.cwd(), 'dist');
const errors: string[] = [];
const fail = (msg: string) => errors.push(msg);
const read = (rel: string) => readFileSync(resolve(DIST, rel), 'utf8');

if (!existsSync(DIST)) {
  console.error('[check:agents] dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

// 1. Every generated file exists and matches what the content produces now.
const files = generateFiles();
for (const f of files) {
  const path = resolve(DIST, f.fileName);
  if (!existsSync(path)) {
    fail(`missing dist/${f.fileName}`);
    continue;
  }
  if (readFileSync(path, 'utf8') !== f.source) fail(`dist/${f.fileName} does not match the content (stale build or hand edit)`);
}
const file = (name: string) => files.find(f => f.fileName === name)!.source;

// 2. llms.txt and the sitemap cover everything.
const llms = file('llms.txt');
if (!/^# .+\n\n> .+/.test(llms)) fail('llms.txt must start with an H1 and a blockquote summary');
for (const p of PROJECTS) if (!llms.includes(absUrl(projectDocPath(p)))) fail(`llms.txt is missing project ${p.id}`);
for (const w of WRITINGS) if (!llms.includes(absUrl(writingDocPath(w)))) fail(`llms.txt is missing post "${w.title}"`);
const sitemap = file('sitemap.xml');
for (const page of PAGES) if (!sitemap.includes(`<loc>${absUrl(page.path)}</loc>`)) fail(`sitemap.xml is missing ${page.path}`);
const robots = file('robots.txt');
for (const ua of AI_USER_AGENTS) if (!robots.includes(`User-agent: ${ua}\nAllow: /`)) fail(`robots.txt does not allow ${ua}`);
if (!robots.includes(`Sitemap: ${absUrl('/sitemap.xml')}`)) fail('robots.txt does not reference the sitemap');

// 3. HTML pages: head tags, JSON-LD equal to the content and valid, no-JS content present.
const pages: { page: typeof HOME; html: string; graph: unknown }[] = [
  { page: HOME, html: 'index.html', graph: buildHomeGraph(HOME, pageLastmod(HOME)) },
  { page: AGENTS, html: 'agents/index.html', graph: buildSubPageGraph(AGENTS, 'For AI agents', pageLastmod(AGENTS)) },
].map(p => ({ ...p, html: read(p.html) }));

for (const { page, html, graph } of pages) {
  const where = page.path;
  for (const needle of [
    `<link rel="canonical" href="${absUrl(page.path)}"`,
    '<meta name="description"',
    '<meta property="og:title"',
    '<meta name="twitter:card"',
    `<link rel="alternate" type="text/markdown" title="Markdown version" href="${absUrl(page.markdownPath!)}"`,
  ]) {
    if (!html.includes(needle)) fail(`${where}: missing ${needle}`);
  }
  if (!/<html lang="en">/.test(html)) fail(`${where}: <html lang> missing`);
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) fail(`${where}: must have exactly one <h1>`);
  if (/<img(?![^>]*\balt=)[^>]*>/.test(html)) fail(`${where}: an <img> has no alt attribute`);

  const blocks = extractJsonLd(html);
  if (blocks.length !== 1) fail(`${where}: expected 1 JSON-LD block, found ${blocks.length}`);
  for (const b of blocks) {
    validateJsonLd(b).forEach(e => fail(`${where} JSON-LD: ${e}`));
    try {
      if (JSON.stringify(JSON.parse(b)) !== JSON.stringify(graph)) fail(`${where}: JSON-LD does not match the content`);
    } catch {
      /* parse error already reported */
    }
  }
}

// 4. The home page is readable without JavaScript and covers every item.
const home = pages[0].html;
const text = home.slice(home.indexOf('<body')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
if (text.split(' ').length < 1500) fail(`home: only ${text.split(' ').length} words without JavaScript`);
for (const p of PROJECTS) {
  if (!home.includes(`id="project-card-${p.id}"`)) fail(`home snapshot is missing project ${p.id}`);
  if (!home.includes(projectId(p))) fail(`home JSON-LD is missing project ${p.id}`);
}
for (const w of WRITINGS) {
  if (!home.includes(`id="writing-item-${w.id}"`)) fail(`home snapshot is missing post ${w.id}`);
  if (!home.includes(writingId(w))) fail(`home JSON-LD is missing post ${w.id}`);
}
for (const id of Object.keys(CITABLE.projectSummaries)) {
  if (!PROJECTS.some(p => p.id === id)) fail(`citable.json has a summary for unknown project "${id}"`);
}
for (const p of PROJECTS) {
  if (!CITABLE.projectSummaries[p.id]) console.warn(`[check:agents] warning: project ${p.id} has no citable summary in citable.json`);
}

// 5. OpenAPI is valid and the API files match it.
const spec = JSON.parse(file('openapi.json'));
validateOpenApiDoc(spec).forEach(e => fail(`openapi.json: ${e}`));
for (const [name, path] of [
  ['api/profile.json', '/api/profile.json'],
  ['api/projects.json', '/api/projects.json'],
  ['api/posts.json', '/api/posts.json'],
] as const) {
  const schema = spec.paths?.[path]?.get?.responses?.['200']?.content?.['application/json']?.schema;
  if (!schema) {
    fail(`openapi.json does not describe ${path}`);
    continue;
  }
  validateAgainst(JSON.parse(file(name)), schema, spec).forEach(e => fail(`${name}: ${e}`));
}
const projectsApi = JSON.parse(file('api/projects.json'));
const postsApi = JSON.parse(file('api/posts.json'));
if (projectsApi.count !== PROJECTS.length) fail('api/projects.json count does not match the content');
if (postsApi.count !== WRITINGS.length) fail('api/posts.json count does not match the content');

// 6. Agent card.
const card = JSON.parse(file('.well-known/agent.json'));
for (const k of ['name', 'description', 'url', 'version', 'capabilities', 'skills', 'defaultInputModes', 'defaultOutputModes']) {
  if (!(k in card)) fail(`agent card is missing ${k}`);
}
if (file('.well-known/agent.json') !== file('.well-known/agent-card.json')) fail('agent.json and agent-card.json differ');

if (errors.length) {
  console.error(`\n[check:agents] ${errors.length} problem(s):\n${errors.map(e => `  - ${e}`).join('\n')}\n`);
  process.exit(1);
}
console.log(`[check:agents] OK: ${files.length} generated files match the content; JSON-LD, OpenAPI and API valid.`);
