/**
 * Dependency-free structural checks for the JSON-LD this site emits:
 * it parses, every node has @type, @ids are unique, every {"@id"} reference
 * resolves inside the graph, and each type carries the fields we promise.
 */
type Node = Record<string, any>;

/** Required properties per @type (what Google and schema.org consumers rely on). */
const REQUIRED: Record<string, string[]> = {
  ProfilePage: ['@id', 'url', 'mainEntity'],
  Person: ['@id', 'name', 'jobTitle', 'url', 'sameAs', 'knowsAbout', 'image'],
  WebSite: ['@id', 'url', 'name'],
  SoftwareSourceCode: ['@id', 'name', 'description', 'codeRepository', 'author'],
  CreativeWork: ['@id', 'name', 'description', 'author'],
  BlogPosting: ['@id', 'headline', 'url', 'datePublished', 'author'],
  TechArticle: ['@id', 'headline', 'url', 'author'],
  BreadcrumbList: ['itemListElement'],
  FAQPage: ['mainEntity'],
  WebPage: ['@id', 'url', 'name'],
};

/** Pull every <script type="application/ld+json"> body out of an HTML document. */
export function extractJsonLd(html: string): string[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
}

export function validateJsonLd(raw: string): string[] {
  const errors: string[] = [];
  let doc: Node;
  try {
    doc = JSON.parse(raw);
  } catch (e) {
    return [`JSON-LD does not parse: ${(e as Error).message}`];
  }
  if (doc['@context'] !== 'https://schema.org') errors.push('@context must be https://schema.org');
  const graph: Node[] = Array.isArray(doc['@graph']) ? doc['@graph'] : [doc];

  const ids = new Set<string>();
  for (const n of graph) {
    if (!n['@type']) errors.push(`node without @type: ${JSON.stringify(n).slice(0, 80)}`);
    if (n['@id']) {
      if (ids.has(n['@id'])) errors.push(`duplicate @id ${n['@id']}`);
      ids.add(n['@id']);
    }
    for (const field of REQUIRED[n['@type']] ?? []) {
      const v = n[field];
      if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) {
        errors.push(`${n['@type']} ${n['@id'] ?? ''} is missing ${field}`);
      }
    }
    if (n.datePublished && !/^\d{4}-\d{2}-\d{2}/.test(n.datePublished)) {
      errors.push(`${n['@id']} datePublished is not ISO 8601: ${n.datePublished}`);
    }
  }

  // Every bare {"@id": ...} reference must point to a node in this graph.
  const walk = (v: unknown, from: string) => {
    if (Array.isArray(v)) return v.forEach(x => walk(x, from));
    if (v && typeof v === 'object') {
      const o = v as Node;
      if (Object.keys(o).length === 1 && typeof o['@id'] === 'string' && !ids.has(o['@id'])) {
        errors.push(`${from} references unknown @id ${o['@id']}`);
      }
      Object.values(o).forEach(x => walk(x, from));
    }
  };
  graph.forEach(n => Object.entries(n).forEach(([k, v]) => k !== '@id' && walk(v, `${n['@id'] ?? n['@type']}.${k}`)));

  return errors;
}
