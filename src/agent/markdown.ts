/**
 * Markdown twins of the site's content, generated from the same data as the
 * HTML. Each doc starts with YAML front matter (title, url, canonical, date,
 * summary) so an agent can cite it without parsing the body.
 *
 * Paths:
 *   /index.md               whole home page
 *   /about.md               bio, the "Intelligence as a Craft" essay, experience, education
 *   /projects.md            all projects, one paragraph each
 *   /projects/<id>.md       one project in full
 *   /writing.md             all posts (excerpts; full text lives on Medium)
 *   /writing/<id>.md        one post
 *   /contact.md             how to reach Faiz
 */
import { PROFILE } from '../data/profile';
import { HERO, INTRO, INTRO_SLIDES, BACKGROUND, PROJECTS, WRITINGS, CONTACT, SECTION_LABELS, CITABLE } from '../data/content';
import type { BackgroundItem, Project, Writing } from '../types';
import { absUrl, parseContentDate } from './site';
import { projectAnchor, writingAnchor } from './jsonld';

export interface MarkdownDoc {
  /** Served path, e.g. "/projects/avalon-self-learning-agents.md". */
  path: string;
  title: string;
  /** One line: used in front matter and in llms.txt. */
  summary: string;
  /** The HTML location this doc mirrors. */
  canonical: string;
  /** ISO date: publish date for posts, last content change for everything else. */
  date?: string;
  /** Markdown body without front matter or H1. */
  body: string;
}

/** Last content change date per doc kind; supplied by the build (git), never the build time. */
export interface DocDates {
  site?: string;
}

const org = (o: unknown) => (typeof o === 'string' ? o : (o as { en: string }).en);
/** Escape characters that would break inline markdown link text or emphasis. */
export const mdText = (s: string) => s.replace(/([\\[\]*_`])/g, '\\$1');
const yaml = (s: string) => JSON.stringify(s); // JSON strings are valid YAML scalars
const heading = (k: keyof typeof SECTION_LABELS.titleHeadlines) =>
  `${SECTION_LABELS.titleHeadlines[k].line1En} ${SECTION_LABELS.titleHeadlines[k].line2En}`;

export const projectDocPath = (p: Project) => `/projects/${p.id}.md`;
/** Readable slug from the Medium URL ("…/whats-left-for-ai-engineers-cae62f1b617e" → "whats-left-for-ai-engineers"), else the id. */
export const writingSlug = (w: Writing) => {
  const last = new URL(w.link).pathname.split('/').filter(Boolean).pop() ?? '';
  return last.replace(/-[0-9a-f]{8,12}$/, '') || w.id;
};
export const writingDocPath = (w: Writing) => `/writing/${writingSlug(w)}.md`;

/** Render a doc as served: front matter, H1, body. */
export function renderDoc(doc: MarkdownDoc): string {
  return [
    '---',
    `title: ${yaml(doc.title)}`,
    `url: ${yaml(absUrl(doc.path))}`,
    `canonical: ${yaml(doc.canonical)}`,
    ...(doc.date ? [`date: ${doc.date}`] : []),
    `author: ${yaml(PROFILE.name)}`,
    `summary: ${yaml(doc.summary)}`,
    '---',
    '',
    `# ${doc.title}`,
    '',
    `> ${doc.summary}`,
    '',
    doc.body.trim(),
    '',
  ].join('\n');
}

function timelineMd(item: BackgroundItem): string {
  return [
    `### ${item.role.en}, ${org(item.organization)}`,
    '',
    `*${item.dateRange}*`,
    '',
    item.popoutCopy.en,
    ...(item.details ? ['', item.details.en] : []),
    ...(item.highlights?.en?.length ? ['', ...item.highlights.en.map(h => `- ${h}`)] : []),
    ...(item.skills?.length ? ['', `Skills: ${item.skills.join(', ')}`] : []),
  ].join('\n');
}

function projectBody(p: Project, level = 2): string {
  const h = '#'.repeat(level);
  const summary = CITABLE.projectSummaries[p.id];
  return [
    ...(summary ? [summary, ''] : []),
    `- Type: ${p.type} project`,
    `- Status: ${p.status}`,
    `- Domains: ${p.domainTags.join(', ')}`,
    `- Stack: ${p.stack.join(', ')}`,
    ...(p.link ? [`- Link: <${p.link}>`] : []),
    `- On the site: <${projectAnchor(p)}>`,
    '',
    `${h} What it is`,
    '',
    p.description.en,
    '',
    `${h} Context`,
    '',
    p.context.en,
    '',
    `${h} Challenge`,
    '',
    p.challenge.en,
    '',
    `${h} Depth and trade-offs`,
    '',
    p.depthTradeoff.en,
  ].join('\n');
}

function writingBody(w: Writing): string {
  return [
    `- Published: ${w.date} on Medium`,
    `- Topic: ${w.topicTag.en}`,
    `- Full article: <${w.link}>`,
    '',
    w.excerpt.en,
    '',
    `*This is the summary. The full article is on Medium: <${w.link}>*`,
  ].join('\n');
}

function contactBody(): string {
  return [
    CONTACT.leadEn,
    '',
    CONTACT.secondaryEn,
    '',
    ...CONTACT.links.map(l => `- ${l.label}: <${l.href}>`),
    `- Medium: <${PROFILE.social.medium}>`,
  ].join('\n');
}

function aboutBody(): string {
  return [
    ...CITABLE.about.flatMap(q => [`## ${q.question}`, '', q.answer, '']),
    `## In ${HERO.handle}'s own words`,
    '',
    ...INTRO.intro.en.flatMap(p => [p, '']),
    `## ${INTRO.readMore.title}`,
    '',
    ...INTRO_SLIDES.slides.flatMap(s => [`### ${s.titleEn}`, '', ...s.paragraphsEn.flatMap(p => [p, ''])]),
    '## Work experience',
    '',
    ...BACKGROUND.columns.find((c: { id: string }) => c.id === 'work')!.items.map((i: BackgroundItem) => timelineMd(i) + '\n'),
    '## Education',
    '',
    ...BACKGROUND.columns.find((c: { id: string }) => c.id === 'education')!.items.map((i: BackgroundItem) => timelineMd(i) + '\n'),
    '## Credentials',
    '',
    ...BACKGROUND.credentials.map((i: BackgroundItem) => timelineMd(i) + '\n'),
  ].join('\n');
}

function projectsIndexBody(): string {
  return PROJECTS.map(
    p => `## [${mdText(p.name)}](${absUrl(projectDocPath(p))})\n\n${p.subtitle.en}\n\n${p.type} · ${p.status} · ${p.stack.join(', ')}`,
  ).join('\n\n');
}

function writingIndexBody(): string {
  return [
    ...WRITINGS.map(
      w => `## [${mdText(w.title)}](${absUrl(writingDocPath(w))})\n\n*${w.date} · ${w.topicTag.en}*\n\n${w.framing.en}\n\nFull article: <${w.link}>`,
    ),
    `All writing: <${PROFILE.social.medium}>`,
  ].join('\n\n');
}

export const ABOUT_SUMMARY = `Who ${PROFILE.name} is: bio, approach, work experience, education and credentials.`;
export const PROJECTS_SUMMARY = `${PROJECTS.length} projects by ${PROFILE.name}: AI agents, LLM products and deep learning research.`;
export const WRITING_SUMMARY = `${WRITINGS.length} essays by ${PROFILE.name} on AI agents, AI engineering, design and education.`;
export const CONTACT_SUMMARY = `How to contact ${PROFILE.name}: email, LinkedIn, GitHub, Instagram, Medium.`;

export function buildMarkdownDocs(dates: DocDates = {}): MarkdownDoc[] {
  const home = absUrl('/');
  const sections: MarkdownDoc[] = [
    { path: '/about.md', title: `About ${PROFILE.name}`, summary: ABOUT_SUMMARY, canonical: `${home}#about`, date: dates.site, body: aboutBody() },
    { path: '/projects.md', title: `Projects by ${PROFILE.name}`, summary: PROJECTS_SUMMARY, canonical: `${home}#projects`, date: dates.site, body: projectsIndexBody() },
    { path: '/writing.md', title: `Writing by ${PROFILE.name}`, summary: WRITING_SUMMARY, canonical: `${home}#writing`, date: dates.site, body: writingIndexBody() },
    { path: '/contact.md', title: `Contact ${PROFILE.name}`, summary: CONTACT_SUMMARY, canonical: `${home}#contact`, date: dates.site, body: contactBody() },
  ];

  const projects: MarkdownDoc[] = PROJECTS.map(p => ({
    path: projectDocPath(p),
    title: p.name,
    summary: p.subtitle.en,
    canonical: projectAnchor(p),
    date: dates.site,
    body: projectBody(p),
  }));

  const writings: MarkdownDoc[] = WRITINGS.map(w => ({
    path: writingDocPath(w),
    title: w.title,
    summary: w.framing.en,
    canonical: w.link,
    date: parseContentDate(w.date),
    body: writingBody(w),
  }));

  const index: MarkdownDoc = {
    path: '/index.md',
    title: `${PROFILE.name} (${HERO.handle}), ${PROFILE.jobTitle}`,
    summary: PROFILE.shortBio,
    canonical: home,
    date: dates.site,
    body: [
      `## ${heading('about')}`,
      '',
      aboutBody().replace(/^(#{2,}) /gm, '#$1 '), // demote one level under this section
      '',
      `## ${heading('projects')}`,
      '',
      ...PROJECTS.flatMap(p => [`### ${p.name}`, '', `**${p.subtitle.en}**`, '', projectBody(p, 4), '']),
      `## ${heading('writing')}`,
      '',
      ...WRITINGS.flatMap(w => [`### ${w.title}`, '', `**${w.framing.en}**`, '', writingBody(w), '']),
      `## ${CONTACT.headingEn}`,
      '',
      contactBody(),
    ].join('\n'),
  };

  return [index, ...sections, ...projects, ...writings];
}
