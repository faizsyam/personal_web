/**
 * robots.txt and sitemap.xml.
 */
import { SITE_URL } from '../data/profile';
import { absUrl, esc, type PageMeta } from './site';

/** AI crawlers and agent fetchers that are explicitly welcomed. */
export const AI_USER_AGENTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
] as const;

export function buildRobotsTxt(): string {
  const groups = [
    '# Everyone is welcome, including AI crawlers and agents.',
    'User-agent: *',
    'Allow: /',
    '',
    ...AI_USER_AGENTS.flatMap(ua => [`User-agent: ${ua}`, 'Allow: /', '']),
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ];
  return groups.join('\n');
}

/**
 * @param lastmod map of page path → ISO date (YYYY-MM-DD), taken from git or
 *   content dates by the caller. Pages without a known date omit <lastmod>.
 */
export function buildSitemapXml(pages: PageMeta[], lastmod: Record<string, string | undefined>): string {
  const urls = pages.map(p => {
    const date = lastmod[p.path];
    return [
      '  <url>',
      `    <loc>${esc(absUrl(p.path))}</loc>`,
      ...(date ? [`    <lastmod>${date}</lastmod>`] : []),
      '  </url>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
