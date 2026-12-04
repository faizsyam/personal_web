/**
 * Single source of truth for who Faiz is, as read by machines:
 * JSON-LD, llms.txt, markdown twins, the static JSON API and the agent card.
 *
 * Facts already present in the section JSON are derived from it, never copied,
 * so editing hero.json / contact.json / background.json updates every output.
 * Only facts that exist nowhere else are written here.
 *
 * Never invent facts. Anything unknown is listed in PROFILE_TODO.
 */
import { HERO, INTRO, CONTACT, BACKGROUND, WORK_ITEMS, EDUCATION_ITEMS, CITABLE } from './content';
import type { BackgroundItem } from '../types';

/** Canonical origin, no trailing slash. */
export const SITE_URL = 'https://faizsyam.vercel.app';

/** Stable JSON-LD node ids, so every page's graph links to the same entities. */
export const IDS = {
  person: `${SITE_URL}/#person`,
  website: `${SITE_URL}/#website`,
  profilePage: `${SITE_URL}/#profilepage`,
} as const;

const linkHref = (id: string) => CONTACT.links.find(l => l.id === id)?.href ?? '';

const EMAIL = linkHref('email').replace(/^mailto:/, '');
const MEDIUM_URL = 'https://faizsyam.medium.com/';

/** A role is current when its range ends in "Present". */
function isCurrent(item: BackgroundItem) {
  return /present/i.test(item.dateRange);
}

const asOrg = (o: unknown) => (typeof o === 'string' ? o : (o as { en: string }).en);

export interface Affiliation {
  name: string;
  role: string;
  dateRange: string;
}

export const PROFILE = {
  name: HERO.fullName,
  /** Short name and the handles used across platforms. */
  alternateNames: [HERO.handle, 'faizsyam', 'faizuddarains'],
  /** Chosen by Faiz on 2026-12-04 among the titles used on the site. */
  jobTitle: 'AI/ML Engineer',
  /** One factual "who I am" sentence (citable.json), used as the description everywhere. */
  shortBio: CITABLE.whoIAm.en,
  /** The hero one-liner, in Faiz's own first-person voice. */
  oneLiner: HERO.oneLiner,
  /** Longer bio: the About paragraphs, English. */
  longBio: INTRO.intro.en,
  longBioId: INTRO.intro.id,
  location: {
    display: HERO.location,
    locality: 'Jakarta',
    country: 'Indonesia',
    remote: /remote/i.test(HERO.location),
  },
  /** Expertise topics: the profile tags, then distinct skills from work history. */
  knowsAbout: Array.from(
    new Set([...HERO.profile.tags, ...WORK_ITEMS.flatMap((w: BackgroundItem) => w.skills ?? [])]),
  ),
  /** Public profiles (schema.org sameAs). Email is excluded. */
  sameAs: [
    ...CONTACT.links.filter(l => l.id !== 'email').map(l => l.href),
    MEDIUM_URL,
  ],
  social: {
    linkedin: linkHref('linkedin'),
    github: linkHref('github'),
    instagram: linkHref('instagram'),
    medium: MEDIUM_URL,
    mediumFeed: `${MEDIUM_URL}feed`,
  },
  email: EMAIL,
  siteUrl: SITE_URL,
  image: `${SITE_URL}/images/profile_1.webp`,
  imagePath: '/images/profile_1.webp',
  worksFor: WORK_ITEMS.filter(isCurrent).map(
    (w: BackgroundItem): Affiliation => ({ name: asOrg(w.organization), role: w.role.en, dateRange: w.dateRange }),
  ),
  pastWork: WORK_ITEMS.filter(w => !isCurrent(w)).map(
    (w: BackgroundItem): Affiliation => ({ name: asOrg(w.organization), role: w.role.en, dateRange: w.dateRange }),
  ),
  alumniOf: EDUCATION_ITEMS.map(
    (e: BackgroundItem): Affiliation => ({ name: asOrg(e.organization), role: e.role.en, dateRange: e.dateRange }),
  ),
  credentials: BACKGROUND.credentials.map(
    (c: BackgroundItem): Affiliation => ({ name: asOrg(c.organization), role: c.role.en, dateRange: c.dateRange }),
  ),
} as const;

/** Facts the outputs would use but that are not in the repo yet. Fill in, never guess. */
export const PROFILE_TODO = [
  'X / Twitter profile URL',
  'Google Scholar profile URL',
  'Hugging Face profile URL',
  'Kaggle profile URL',
  'ORCID iD',
] as const;

export type Profile = typeof PROFILE;
