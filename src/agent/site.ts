/**
 * Site-level registry for machine-readable outputs: the pages that exist,
 * their metadata, and small helpers shared by every generator in src/agent/.
 *
 * Everything here is pure (no fs, no git): the Vite plugin in
 * scripts/vite-agent-readiness.ts supplies anything that needs Node.
 */
import { PROFILE, SITE_URL } from '../data/profile';
import { HERO } from '../data/content';

export interface PageMeta {
  /** URL path, always starting with "/". */
  path: string;
  title: string;
  description: string;
  /** Source files whose last change dates this page (for sitemap lastmod). */
  sources: string[];
  /** Path of the markdown twin, if any (Phase 4). */
  markdownPath?: string;
}

export const absUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`);

export const HOME: PageMeta = {
  path: '/',
  title: `${PROFILE.name} (${HERO.handle}) · ${PROFILE.jobTitle}`,
  description: `${PROFILE.name} (${HERO.handle}), ${PROFILE.jobTitle} based in ${PROFILE.location.locality}, ${PROFILE.location.country}. ${PROFILE.shortBio}`,
  sources: ['src/data/sections', 'src/data/profile.ts'],
  markdownPath: '/index.md',
};

/** Every HTML page on the site. Later phases append to this list. */
export const PAGES: PageMeta[] = [HOME];

/** Escape text for HTML element content and double-quoted attributes. */
export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** "Sep 21, 2026" → "2026-09-21". Returns undefined for anything else, never a guess. */
export function parseContentDate(s: string): string | undefined {
  const m = /^([A-Za-z]{3})[a-z]*\s+(\d{1,2}),\s*(\d{4})$/.exec(s.trim());
  if (!m) return undefined;
  const month = MONTHS[m[1].toLowerCase()];
  if (month === undefined) return undefined;
  return new Date(Date.UTC(Number(m[3]), month, Number(m[2]))).toISOString().slice(0, 10);
}
