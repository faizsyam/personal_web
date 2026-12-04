/**
 * schema.org JSON-LD, generated from PROFILE and the content JSON.
 *
 * Every entity has a stable @id under SITE_URL, so the Person, the WebSite,
 * each project and each post connect into one graph that crawlers can merge
 * across pages.
 */
import { PROFILE, IDS, SITE_URL } from '../data/profile';
import { PROJECTS, WRITINGS, CITABLE } from '../data/content';
import type { Project, Writing } from '../types';
import { absUrl, parseContentDate, type PageMeta } from './site';

type Node = Record<string, unknown>;

/** Stack entries that are programming languages. Everything else (frameworks, tools) goes to keywords. */
const PROGRAMMING_LANGUAGES = new Set(['Python', 'C++', 'C#', 'TypeScript', 'JavaScript', 'SQL', 'Java', 'Go', 'Rust', 'PHP']);

const CODE_HOSTS = /^https:\/\/(github\.com|gitlab\.com|bitbucket\.org)\//;

export const projectId = (p: Project) => `${SITE_URL}/#project-${p.id}`;
export const writingId = (w: Writing) => `${SITE_URL}/#writing-${w.id}`;
/** Fragment the SPA and the static snapshot both render for each card. */
export const projectAnchor = (p: Project) => `${SITE_URL}/#project-card-${p.id}`;
export const writingAnchor = (w: Writing) => `${SITE_URL}/#writing-item-${w.id}`;

const orgNode = (name: string, type: 'Organization' | 'CollegeOrUniversity') => ({ '@type': type, name });

export function personNode(): Node {
  return {
    '@type': 'Person',
    '@id': IDS.person,
    name: PROFILE.name,
    alternateName: PROFILE.alternateNames,
    jobTitle: PROFILE.jobTitle,
    description: PROFILE.shortBio,
    url: `${SITE_URL}/`,
    image: { '@type': 'ImageObject', url: PROFILE.image, caption: `Portrait of ${PROFILE.name}` },
    email: `mailto:${PROFILE.email}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: PROFILE.location.locality,
      addressCountry: PROFILE.location.country,
    },
    knowsAbout: PROFILE.knowsAbout,
    sameAs: PROFILE.sameAs,
    worksFor: PROFILE.worksFor.map(w => orgNode(w.name, 'Organization')),
    alumniOf: PROFILE.alumniOf.map(e => orgNode(e.name, 'CollegeOrUniversity')),
    hasCredential: PROFILE.alumniOf.map(e => ({
      '@type': 'EducationalOccupationalCredential',
      name: e.role,
      credentialCategory: 'degree',
      recognizedBy: orgNode(e.name, 'CollegeOrUniversity'),
    })),
  };
}

export function websiteNode(): Node {
  return {
    '@type': 'WebSite',
    '@id': IDS.website,
    url: `${SITE_URL}/`,
    name: PROFILE.name,
    description: `Personal website and portfolio of ${PROFILE.name}, ${PROFILE.jobTitle}.`,
    inLanguage: ['en', 'id'],
    author: { '@id': IDS.person },
    publisher: { '@id': IDS.person },
  };
}

export function projectNode(p: Project): Node {
  const isCode = !!p.link && CODE_HOSTS.test(p.link);
  const languages = p.stack.filter(s => PROGRAMMING_LANGUAGES.has(s));
  return {
    '@type': isCode ? 'SoftwareSourceCode' : 'CreativeWork',
    '@id': projectId(p),
    name: p.name,
    headline: p.subtitle.en,
    description: CITABLE.projectSummaries[p.id] ?? p.description.en,
    abstract: p.description.en,
    url: projectAnchor(p),
    ...(p.link ? (isCode ? { codeRepository: p.link } : { sameAs: p.link }) : {}),
    ...(isCode && languages.length ? { programmingLanguage: languages } : {}),
    keywords: [...p.domainTags, ...p.stack.filter(s => !PROGRAMMING_LANGUAGES.has(s))],
    creativeWorkStatus: p.status,
    genre: `${p.type} project`,
    ...(p.imagePath ? { image: absUrl(p.imagePath) } : {}),
    inLanguage: 'en',
    author: { '@id': IDS.person },
  };
}

export function writingNode(w: Writing): Node {
  const published = parseContentDate(w.date);
  return {
    '@type': 'BlogPosting',
    '@id': writingId(w),
    headline: w.title,
    description: w.framing.en,
    abstract: w.excerpt.en,
    url: w.link,
    mainEntityOfPage: w.link,
    ...(published ? { datePublished: published } : {}),
    articleSection: w.topicTag.en,
    keywords: w.topicTag.en,
    ...(w.imagePath ? { image: absUrl(w.imagePath) } : {}),
    inLanguage: 'en',
    author: { '@id': IDS.person },
    publisher: { '@id': IDS.person },
    isPartOf: { '@type': 'Blog', name: `${PROFILE.name} on Medium`, url: PROFILE.social.medium },
  };
}

const FAQ_ID = `${SITE_URL}/#faq`;

/** The question-style About answers, as a FAQPage. They are rendered in the static snapshot's About section. */
export function faqNode(): Node {
  return {
    '@type': 'FAQPage',
    '@id': FAQ_ID,
    name: `Questions about ${PROFILE.name}`,
    about: { '@id': IDS.person },
    mainEntity: CITABLE.about.map(q => ({
      '@type': 'Question',
      name: q.question,
      url: `${SITE_URL}/#faq-${q.id}`,
      acceptedAnswer: { '@type': 'Answer', text: q.answer },
    })),
  };
}

export function breadcrumbNode(page: PageMeta, trail: { name: string; path: string }[]): Node {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${absUrl(page.path)}#breadcrumb`,
    itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: absUrl(t.path) })),
  };
}

/** Graph for the home page: ProfilePage → Person, WebSite, every project and post. */
export function buildHomeGraph(page: PageMeta, dateModified?: string): Node {
  const projects = PROJECTS.map(projectNode);
  const writings = WRITINGS.map(writingNode);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': IDS.profilePage,
        url: absUrl(page.path),
        name: page.title,
        description: page.description,
        inLanguage: 'en',
        isPartOf: { '@id': IDS.website },
        mainEntity: { '@id': IDS.person },
        about: { '@id': IDS.person },
        ...(dateModified ? { dateModified } : {}),
        hasPart: [{ '@id': FAQ_ID }, ...projects, ...writings].map(n => ({ '@id': n['@id'] })),
      },
      personNode(),
      websiteNode(),
      faqNode(),
      ...projects,
      ...writings,
    ],
  };
}

/** Graph for a plain sub-page (e.g. /agents): WebPage + breadcrumb, linked to the same Person and WebSite. */
export function buildSubPageGraph(page: PageMeta, crumbName: string, dateModified?: string): Node {
  const url = absUrl(page.path);
  const crumbs = breadcrumbNode(page, [
    { name: 'Home', path: '/' },
    { name: crumbName, path: page.path },
  ]);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: page.title,
        description: page.description,
        inLanguage: 'en',
        isPartOf: { '@id': IDS.website },
        about: { '@id': IDS.person },
        author: { '@id': IDS.person },
        breadcrumb: { '@id': crumbs['@id'] },
        ...(dateModified ? { dateModified } : {}),
      },
      crumbs,
      personNode(),
      websiteNode(),
    ],
  };
}

/** Serialise for a <script type="application/ld+json"> tag; "<" is escaped so no content can close the script. */
export function jsonLdScript(graph: Node): string {
  return `<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>`;
}
