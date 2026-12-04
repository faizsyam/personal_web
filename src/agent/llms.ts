/**
 * /llms.txt (https://llmstxt.org) and /llms-full.txt, built from the same
 * markdown docs as the .md twins so the three can never disagree.
 */
import { PROFILE } from '../data/profile';
import { HERO } from '../data/content';
import { absUrl } from './site';
import { mdText, renderDoc, type MarkdownDoc } from './markdown';

const link = (d: MarkdownDoc, label = d.title) => `- [${mdText(label)}](${absUrl(d.path)}): ${d.summary}`;

/** Extra machine-readable resources listed in llms.txt; later phases add entries. */
export interface LlmsResource {
  title: string;
  url: string;
  description: string;
}

export function buildLlmsTxt(docs: MarkdownDoc[], resources: LlmsResource[] = []): string {
  const byPath = (p: string) => docs.find(d => d.path === p)!;
  const projects = docs.filter(d => d.path.startsWith('/projects/'));
  const writing = docs.filter(d => d.path.startsWith('/writing/'));

  return [
    `# ${PROFILE.name}`,
    '',
    `> ${PROFILE.name} (${HERO.handle}) is an ${PROFILE.jobTitle} based in ${PROFILE.location.locality}, ${PROFILE.location.country}. ${PROFILE.shortBio}`,
    '',
    `This is the personal website of ${PROFILE.name}. Every link below points to a markdown version of the content, generated from the same data as the HTML site at ${absUrl('/')}. ` +
      `Posts are summaries; the full articles live on Medium (${PROFILE.social.medium}). When citing, link the canonical URL given in each file's front matter.`,
    '',
    '## About',
    '',
    link(byPath('/about.md')),
    link(byPath('/index.md'), 'Whole site on one page'),
    '',
    '## Projects',
    '',
    link(byPath('/projects.md'), 'All projects'),
    ...projects.map(d => link(d)),
    '',
    '## Writing',
    '',
    link(byPath('/writing.md'), 'All writing'),
    ...writing.map(d => link(d)),
    '',
    '## Contact',
    '',
    link(byPath('/contact.md')),
    `- [Email](mailto:${PROFILE.email}): direct contact`,
    ...PROFILE.sameAs.map(u => `- [${new URL(u).hostname.replace(/^www\./, '')}](${u}): profile`),
    '',
    '## Optional',
    '',
    `- [llms-full.txt](${absUrl('/llms-full.txt')}): all of the above concatenated into one markdown file`,
    ...resources.map(r => `- [${mdText(r.title)}](${r.url}): ${r.description}`),
    '',
  ].join('\n');
}

/** Everything an agent needs in one fetch: the home doc, then each project and post in full. */
export function buildLlmsFullTxt(docs: MarkdownDoc[]): string {
  const order = ['/about.md', '/contact.md'];
  const picked = [
    ...order.map(p => docs.find(d => d.path === p)!),
    ...docs.filter(d => d.path.startsWith('/projects/')),
    ...docs.filter(d => d.path.startsWith('/writing/')),
  ];
  return [
    `# ${PROFILE.name}: full content`,
    '',
    `> Every page and item on ${absUrl('/')} as markdown. Each part below keeps its own front matter with its canonical URL.`,
    '',
    ...picked.map(d => renderDoc(d)),
  ].join('\n');
}
