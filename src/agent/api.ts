/**
 * Read-only JSON API, generated at build time as static files:
 *   /api/profile.json   who Faiz is
 *   /api/projects.json  every project
 *   /api/posts.json     every post (summaries; full text on Medium)
 *
 * Same data as the HTML, markdown and JSON-LD. The shapes are described by
 * /openapi.json (src/agent/openapi.ts); Phase 7's check keeps the two in sync.
 */
import { PROFILE, SITE_URL, IDS } from '../data/profile';
import { PROJECTS, WRITINGS, CITABLE } from '../data/content';
import { absUrl, parseContentDate } from './site';
import { projectAnchor } from './jsonld';
import { projectDocPath, writingDocPath, writingSlug } from './markdown';

export const API_VERSION = '1.0.0';

/** Common envelope metadata. `updated` is the last content change (git), never the build time. */
function meta(self: string, updated?: string) {
  return {
    self: absUrl(self),
    site: `${SITE_URL}/`,
    description: `Static, read-only data about ${PROFILE.name}, generated from the same source as the website.`,
    docs: absUrl('/openapi.json'),
    ...(updated ? { updated } : {}),
    version: API_VERSION,
  };
}

export function buildProfileJson(updated?: string) {
  return {
    meta: meta('/api/profile.json', updated),
    profile: {
      id: IDS.person,
      name: PROFILE.name,
      alternateNames: [...PROFILE.alternateNames],
      jobTitle: PROFILE.jobTitle,
      summary: PROFILE.shortBio,
      oneLiner: PROFILE.oneLiner,
      bio: { en: [...PROFILE.longBio], id: [...PROFILE.longBioId] },
      location: { ...PROFILE.location },
      knowsAbout: [...PROFILE.knowsAbout],
      worksFor: PROFILE.worksFor.map(a => ({ ...a })),
      pastWork: PROFILE.pastWork.map(a => ({ ...a })),
      education: PROFILE.alumniOf.map(a => ({ ...a })),
      credentials: PROFILE.credentials.map(a => ({ ...a })),
      faq: CITABLE.about.map(q => ({ question: q.question, answer: q.answer })),
      contact: { email: PROFILE.email, ...PROFILE.social },
      sameAs: [...PROFILE.sameAs],
      image: PROFILE.image,
      url: `${SITE_URL}/`,
      markdown: absUrl('/about.md'),
    },
  };
}

export function buildProjectsJson(updated?: string) {
  return {
    meta: meta('/api/projects.json', updated),
    count: PROJECTS.length,
    projects: PROJECTS.map(p => ({
      id: p.id,
      name: p.name,
      subtitle: { en: p.subtitle.en, id: p.subtitle.id },
      summary: CITABLE.projectSummaries[p.id] ?? p.description.en,
      description: { en: p.description.en, id: p.description.id },
      context: p.context.en,
      challenge: p.challenge.en,
      tradeoffs: p.depthTradeoff.en,
      type: p.type,
      status: p.status,
      domains: [...p.domainTags],
      stack: [...p.stack],
      ...(p.link ? { link: p.link } : {}),
      ...(p.imagePath ? { image: absUrl(p.imagePath) } : {}),
      url: projectAnchor(p),
      markdown: absUrl(projectDocPath(p)),
    })),
  };
}

export function buildPostsJson(updated?: string) {
  return {
    meta: meta('/api/posts.json', updated),
    count: WRITINGS.length,
    posts: WRITINGS.map(w => ({
      id: writingSlug(w),
      title: w.title,
      url: w.link,
      date: parseContentDate(w.date) ?? w.date,
      summary: w.framing.en,
      excerpt: w.excerpt.en,
      tags: [w.topicTag.en],
      publisher: 'Medium',
      ...(w.imagePath ? { image: absUrl(w.imagePath) } : {}),
      markdown: absUrl(writingDocPath(w)),
    })),
  };
}
