/**
 * Vite plugin: agent-readiness outputs, generated from src/data at build time.
 *
 * - transformIndexHtml: injects <head> meta + JSON-LD, the home page's static
 *   snapshot, and the whole /agents page body.
 * - generateBundle:     emits robots.txt, sitemap.xml, llms*.txt, the .md twins,
 *   the JSON API, openapi.json and the agent card into dist/.
 * - configureServer / configurePreviewServer: serve the same files and the
 *   /agents route from `npm run dev` and `npm run preview`.
 *
 * All content comes from the pure generators in src/agent/. This file only adds
 * what needs Node: git dates for lastmod.
 */
import { execFileSync } from 'child_process';
import type { Connect, Plugin } from 'vite';
import { HOME, parseContentDate, absUrl, type PageMeta } from '../src/agent/site';
import { buildHeadTags } from '../src/agent/head';
import { buildHomeSnapshot, SNAPSHOT_STYLE } from '../src/agent/snapshot';
import { buildRobotsTxt, buildSitemapXml } from '../src/agent/crawl';
import { buildHomeGraph, buildSubPageGraph, jsonLdScript } from '../src/agent/jsonld';
import { buildMarkdownDocs, renderDoc } from '../src/agent/markdown';
import { buildLlmsTxt, buildLlmsFullTxt } from '../src/agent/llms';
import { buildProfileJson, buildProjectsJson, buildPostsJson } from '../src/agent/api';
import { buildOpenApi } from '../src/agent/openapi';
import { buildAgentCard } from '../src/agent/agentCard';
import { AGENTS, buildAgentsHtml, buildAgentsDoc } from '../src/agent/agentsPage';
import { WRITINGS } from '../src/data/content';

export interface GeneratedFile {
  fileName: string;
  contentType: string;
  source: string;
}

/** Every HTML page on the site, in sitemap order. */
export const PAGES: PageMeta[] = [HOME, AGENTS];

/** Last commit date (YYYY-MM-DD) touching any of the page's sources, or undefined without git. */
function gitDate(sources: string[]): string | undefined {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...sources], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : undefined;
  } catch {
    return undefined;
  }
}

/** Newest dated item in the content; the fallback when git history is unavailable (e.g. CI without .git). */
function newestContentDate(): string | undefined {
  return WRITINGS.map(w => parseContentDate(w.date))
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
}

export function pageLastmod(page: PageMeta): string | undefined {
  return gitDate(page.sources) ?? newestContentDate();
}

const JSON_TYPE = 'application/json; charset=utf-8';
const MD_TYPE = 'text/markdown; charset=utf-8';
const TXT_TYPE = 'text/plain; charset=utf-8';
const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

export function generateFiles(): GeneratedFile[] {
  const lastmod = Object.fromEntries(PAGES.map(p => [p.path, pageLastmod(p)]));
  const updated = lastmod[HOME.path];
  const docs = [...buildMarkdownDocs({ site: updated }), buildAgentsDoc(lastmod[AGENTS.path])];
  const agentCard = json(buildAgentCard());

  return [
    { fileName: 'robots.txt', contentType: TXT_TYPE, source: buildRobotsTxt() },
    { fileName: 'sitemap.xml', contentType: 'application/xml; charset=utf-8', source: buildSitemapXml(PAGES, lastmod) },
    {
      fileName: 'llms.txt',
      contentType: TXT_TYPE,
      source: buildLlmsTxt(docs, [
        { title: 'For AI agents', url: absUrl('/agents.md'), description: 'what is machine-readable here and how to use it' },
        { title: 'Profile API', url: absUrl('/api/profile.json'), description: 'profile as JSON' },
        { title: 'Projects API', url: absUrl('/api/projects.json'), description: 'all projects as JSON' },
        { title: 'Posts API', url: absUrl('/api/posts.json'), description: 'all posts as JSON' },
        { title: 'OpenAPI', url: absUrl('/openapi.json'), description: 'OpenAPI 3.1 description of the JSON API' },
        { title: 'Agent card', url: absUrl('/.well-known/agent.json'), description: 'A2A-style agent card' },
      ]),
    },
    { fileName: 'llms-full.txt', contentType: TXT_TYPE, source: buildLlmsFullTxt(docs) },
    ...docs.map(d => ({ fileName: d.path.slice(1), contentType: MD_TYPE, source: renderDoc(d) })),
    { fileName: 'api/profile.json', contentType: JSON_TYPE, source: json(buildProfileJson(updated)) },
    { fileName: 'api/projects.json', contentType: JSON_TYPE, source: json(buildProjectsJson(updated)) },
    { fileName: 'api/posts.json', contentType: JSON_TYPE, source: json(buildPostsJson(updated)) },
    { fileName: 'openapi.json', contentType: JSON_TYPE, source: json(buildOpenApi()) },
    { fileName: '.well-known/agent.json', contentType: JSON_TYPE, source: agentCard },
    { fileName: '.well-known/agent-card.json', contentType: JSON_TYPE, source: agentCard },
  ];
}

const HEAD_MARK = '<!--agent:head-->';
const ROOT_MARK = '<!--agent:snapshot-->';
const AGENTS_MARK = '<!--agent:agents-->';

function requireMarks(html: string, file: string, marks: string[]) {
  for (const m of marks) {
    if (!html.includes(m)) throw new Error(`[agent-readiness] ${file} is missing the ${m} marker`);
  }
}

/** Serve generated files, and map /agents to the /agents/ page, on the dev and preview servers. */
function middleware(): Connect.NextHandleFunction {
  return (req, res, next) => {
    const path = (req.url ?? '').split('?')[0];
    if (path === '/agents') {
      req.url = '/agents/';
      return next();
    }
    const file = generateFiles().find(f => `/${f.fileName}` === path);
    if (!file) return next();
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.end(file.source);
  };
}

export function agentReadinessPlugin(): Plugin {
  return {
    name: 'agent-readiness',

    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const file = ctx.filename.replace(/\\/g, '/');
        if (file.endsWith('/agents/index.html')) {
          requireMarks(html, 'agents/index.html', [HEAD_MARK, AGENTS_MARK]);
          const graph = buildSubPageGraph(AGENTS, 'For AI agents', pageLastmod(AGENTS));
          return html
            .replace(HEAD_MARK, buildHeadTags(AGENTS, [jsonLdScript(graph)]).trimStart())
            .replace(AGENTS_MARK, buildAgentsHtml());
        }
        if (file.endsWith('/index.html')) {
          requireMarks(html, 'index.html', [HEAD_MARK, ROOT_MARK]);
          return html
            .replace(HEAD_MARK, `${buildHeadTags(HOME, [jsonLdScript(buildHomeGraph(HOME, pageLastmod(HOME)))]).trimStart()}\n    ${SNAPSHOT_STYLE}`)
            .replace(ROOT_MARK, buildHomeSnapshot());
        }
        return html;
      },
    },

    generateBundle() {
      for (const f of generateFiles()) {
        this.emitFile({ type: 'asset', fileName: f.fileName, source: f.source });
      }
    },

    configureServer(server) {
      server.middlewares.use(middleware());
    },

    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        if ((req.url ?? '').split('?')[0] === '/agents') req.url = '/agents/';
        next();
      });
    },
  };
}
