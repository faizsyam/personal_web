/**
 * Static, semantic HTML version of the home page, generated from the same
 * data the SPA renders. It is written into <div id="root"> at build time so
 * crawlers and agents that do not run JavaScript see the full content.
 *
 * For JS visitors nothing changes: a cover in the loader's background colour
 * sits on top until React's createRoot replaces #root, exactly as before.
 * Without JS, a <noscript> style removes the cover and the snapshot is readable.
 */
import { PROFILE } from '../data/profile';
import { HERO, INTRO, INTRO_SLIDES, SECTION_LABELS, BACKGROUND, PROJECTS, WRITINGS, CONTACT, UI, CITABLE } from '../data/content';
import type { BackgroundItem } from '../types';
import { esc, parseContentDate } from './site';

const org = (o: unknown) => (typeof o === 'string' ? o : (o as { en: string }).en);
const heading = (k: keyof typeof SECTION_LABELS.titleHeadlines) =>
  `${SECTION_LABELS.titleHeadlines[k].line1En} ${SECTION_LABELS.titleHeadlines[k].line2En}`;
const paras = (ps: string[]) => ps.map(p => `<p>${esc(p)}</p>`).join('\n');

function timelineItem(item: BackgroundItem): string {
  const highlights = item.highlights?.en?.length
    ? `<ul>${item.highlights.en.map(h => `<li>${esc(h)}</li>`).join('')}</ul>`
    : '';
  const skills = item.skills?.length ? `<p>Skills: ${esc(item.skills.join(', '))}</p>` : '';
  return `<article id="timeline-item-${esc(item.id)}">
<h4>${esc(item.role.en)}, ${esc(org(item.organization))}</h4>
<p><small>${esc(item.dateRange)}</small></p>
<p>${esc(item.popoutCopy.en)}</p>
${item.details ? `<p>${esc(item.details.en)}</p>` : ''}
${highlights}
${skills}
</article>`;
}

export function buildHomeSnapshot(): string {
  const nav = SECTION_LABELS.navItems
    .map(n => `<li><a href="#${esc(n.id)}">${esc(n.labelEn)}</a></li>`)
    .join('');

  const columns = BACKGROUND.columns
    .map(
      (c: { id: string; items: BackgroundItem[] }) =>
        `<h3>${c.id === 'work' ? 'Work experience' : 'Education'}</h3>\n${c.items.map(timelineItem).join('\n')}`,
    )
    .join('\n');

  const projects = PROJECTS.map(
    p => `<article id="project-card-${esc(p.id)}">
<h3>${esc(p.name)}</h3>
${CITABLE.projectSummaries[p.id] ? `<p>${esc(CITABLE.projectSummaries[p.id])}</p>` : ''}
<p><strong>${esc(p.subtitle.en)}</strong></p>
<p><small>${esc(p.type)} project · ${esc(p.status)} · ${esc(p.domainTags.join(', '))}</small></p>
${p.imagePath ? `<img src="${esc(p.imagePath)}" alt="${esc(`${p.name} cover image`)}" width="320" loading="lazy" />` : ''}
<p>${esc(p.description.en)}</p>
<p><em>Context:</em> ${esc(p.context.en)}</p>
<p><em>Challenge:</em> ${esc(p.challenge.en)}</p>
<p><em>Trade-offs:</em> ${esc(p.depthTradeoff.en)}</p>
<p>Stack: ${esc(p.stack.join(', '))}</p>
${p.link ? `<p><a href="${esc(p.link)}" rel="noopener">Project link</a></p>` : ''}
</article>`,
  ).join('\n');

  const writings = WRITINGS.map(w => {
    const iso = parseContentDate(w.date);
    return `<article id="writing-item-${esc(w.id)}">
<h3><a href="${esc(w.link)}" rel="noopener">${esc(w.title)}</a></h3>
<p><small>${iso ? `<time datetime="${iso}">${esc(w.date)}</time>` : esc(w.date)} · ${esc(w.topicTag.en)} · on Medium</small></p>
<p><strong>${esc(w.framing.en)}</strong></p>
<p>${esc(w.excerpt.en)}</p>
</article>`;
  }).join('\n');

  const slides = INTRO_SLIDES.slides
    .map(s => `<h4>${esc(s.titleEn)}</h4>\n${paras(s.paragraphsEn)}`)
    .join('\n');

  const contact = CONTACT.links
    .map(l => `<li><a href="${esc(l.href)}"${l.id === 'email' ? '' : ' rel="me noopener"'}>${esc(l.label)}: ${esc(l.display)}</a></li>`)
    .join('');

  return `<div data-snapshot-cover aria-hidden="true"></div>
<div data-static-snapshot>
<header>
<nav aria-label="Sections"><ul><li><a href="#home">Home</a></li>${nav}</ul></nav>
</header>
<main>
<section id="home">
<h1>${esc(PROFILE.name)} (${esc(HERO.handle)}), ${esc(PROFILE.jobTitle)}</h1>
<img src="${esc(PROFILE.imagePath)}" alt="${esc(`Portrait of ${PROFILE.name}`)}" width="240" height="240" />
<p>${esc(PROFILE.shortBio)}</p>
<p>${esc(PROFILE.oneLiner)}</p>
<p>${esc(HERO.tagline.headlineEn)} ${esc(HERO.tagline.tailEn)}</p>
<p>${esc(PROFILE.location.display)}. ${esc(HERO.profile.bio)} Focus: ${esc(HERO.profile.tags.join(', '))}.</p>
</section>
<section id="about">
<h2>${esc(heading('about'))}</h2>
${CITABLE.about.map(q => `<h3 id="faq-${esc(q.id)}">${esc(q.question)}</h3>\n<p>${esc(q.answer)}</p>`).join('\n')}
<h3>In ${esc(HERO.handle)}'s own words</h3>
${paras(INTRO.intro.en)}
<h3>${esc(INTRO.readMore.title)}</h3>
${slides}
</section>
<section id="work">
<h2>${esc(heading('work'))}</h2>
${columns}
<h3>Credentials</h3>
${BACKGROUND.credentials.map(timelineItem).join('\n')}
</section>
<section id="projects">
<h2>${esc(heading('projects'))}</h2>
${projects}
</section>
<section id="writing">
<h2>${esc(heading('writing'))}</h2>
${writings}
<p><a href="${esc(PROFILE.social.medium)}" rel="me noopener">All writing on Medium</a></p>
</section>
<section id="contact">
<h2>${esc(CONTACT.headingEn)}</h2>
<p>${esc(CONTACT.leadEn)}</p>
<p>${esc(CONTACT.secondaryEn)}</p>
<ul>${contact}</ul>
</section>
</main>
<footer><p>${esc(UI.footer.copyrightEn)} · <a href="/agents">For AI agents</a> · <a href="/llms.txt">llms.txt</a></p></footer>
</div>`;
}

/** Styles for the snapshot and its cover. Plain CSS so it does not depend on Tailwind's scan. */
export const SNAPSHOT_STYLE = `<style>
      [data-snapshot-cover]{position:fixed;inset:0;z-index:100;background:#FAF9F6}
      [data-static-snapshot]{max-width:46rem;margin:0 auto;padding:2rem 1.5rem;line-height:1.6;font-family:"General Sans",system-ui,sans-serif;color:#111110}
      [data-static-snapshot] img{max-width:100%;height:auto}
      [data-static-snapshot] nav ul{display:flex;flex-wrap:wrap;gap:1rem;list-style:none;padding:0}
    </style>
    <noscript><style>[data-snapshot-cover]{display:none}</style></noscript>`;
