/**
 * <head> tags for a page: description, canonical, Open Graph, Twitter,
 * alternates. Injected at build time by the Vite plugin.
 */
import { PROFILE } from '../data/profile';
import { absUrl, esc, type PageMeta } from './site';

export function buildHeadTags(page: PageMeta, extra: string[] = []): string {
  const url = absUrl(page.path);
  const image = PROFILE.image;
  const isProfile = page.path === '/';
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<meta name="author" content="${esc(PROFILE.name)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="${isProfile ? 'profile' : 'website'}" />`,
    `<meta property="og:site_name" content="${esc(PROFILE.name)}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:alt" content="${esc(`Portrait of ${PROFILE.name}`)}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:locale:alternate" content="id_ID" />`,
    ...(isProfile
      ? [
          `<meta property="profile:first_name" content="${esc(PROFILE.name.split(' ')[0])}" />`,
          `<meta property="profile:last_name" content="${esc(PROFILE.name.split(' ').slice(1).join(' '))}" />`,
        ]
      : []),
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    `<link rel="alternate" type="application/rss+xml" title="${esc(`${PROFILE.name} on Medium`)}" href="${esc(PROFILE.social.mediumFeed)}" />`,
    ...PROFILE.sameAs.map(href => `<link rel="me" href="${esc(href)}" />`),
    ...(page.markdownPath
      ? [`<link rel="alternate" type="text/markdown" title="Markdown version" href="${esc(absUrl(page.markdownPath))}" />`]
      : []),
    ...extra,
  ];
  return tags.map(t => `    ${t}`).join('\n');
}
