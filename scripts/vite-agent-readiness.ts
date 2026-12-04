/**
 * Vite plugin: agent-readiness outputs, generated from src/data at build time.
 *
 * - transformIndexHtml: injects <head> meta, JSON-LD and the static semantic snapshot.
 * - generateBundle:     emits robots.txt, sitemap.xml, llms.txt, llms-full.txt and the .md twins into dist/.
 * - configureServer:    serves the same files from `npm run dev`.
 *
 * All content comes from the pure generators in src/agent/. This file only adds
 * what needs Node: git dates for sitemap lastmod.
 */
import { execFileSync } from 'child_process';
import type { Plugin } from 'vite';
import { PAGES, HOME, parseContentDate, type PageMeta } from '../src/agent/site';
import { buildHeadTags } from '../src/agent/head';
import { buildHomeSnapshot, SNAPSHOT_STYLE } from '../src/agent/snapshot';
import { buildRobotsTxt, buildSitemapXml } from '../src/agent/crawl';
import { buildHomeGraph, jsonLdScript } from '../src/agent/jsonld';
import { buildMarkdownDocs, renderDoc } from '../src/agent/markdown';
import { buildLlmsTxt, buildLlmsFullTxt } from '../src/agent/llms';
import { WRITINGS } from '../src/data/content';

interface GeneratedFile {
  fileName: string;
  contentType: string;
  source: string;
}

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

export function generateFiles(): GeneratedFile[] {
  const lastmod = Object.fromEntries(PAGES.map(p => [p.path, pageLastmod(p)]));
  const docs = buildMarkdownDocs({ site: lastmod[HOME.path] });
  const md = 'text/markdown; charset=utf-8';
  const txt = 'text/plain; charset=utf-8';
  return [
    { fileName: 'robots.txt', contentType: txt, source: buildRobotsTxt() },
    { fileName: 'sitemap.xml', contentType: 'application/xml; charset=utf-8', source: buildSitemapXml(PAGES, lastmod) },
    { fileName: 'llms.txt', contentType: txt, source: buildLlmsTxt(docs) },
    { fileName: 'llms-full.txt', contentType: txt, source: buildLlmsFullTxt(docs) },
    ...docs.map(d => ({ fileName: d.path.slice(1), contentType: md, source: renderDoc(d) })),
  ];
}

const HEAD_MARK = '<!--agent:head-->';
const ROOT_MARK = '<!--agent:snapshot-->';

export function agentReadinessPlugin(): Plugin {
  return {
    name: 'agent-readiness',

    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!ctx.filename.replace(/\\/g, '/').endsWith('/index.html') || ctx.filename.includes('/agents/')) return html;
        if (!html.includes(HEAD_MARK) || !html.includes(ROOT_MARK)) {
          throw new Error('[agent-readiness] index.html is missing the agent:head or agent:snapshot marker');
        }
        return html
          .replace(HEAD_MARK, `${buildHeadTags(HOME, [jsonLdScript(buildHomeGraph(HOME, pageLastmod(HOME)))]).trimStart()}\n    ${SNAPSHOT_STYLE}`)
          .replace(ROOT_MARK, buildHomeSnapshot());
      },
    },

    generateBundle() {
      for (const f of generateFiles()) {
        this.emitFile({ type: 'asset', fileName: f.fileName, source: f.source });
      }
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0].replace(/^\//, '');
        const file = generateFiles().find(f => f.fileName === path);
        if (!file) return next();
        res.setHeader('Content-Type', file.contentType);
        res.end(file.source);
      });
    },
  };
}
