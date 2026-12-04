/**
 * /openapi.json (OpenAPI 3.1) describing the static JSON API, plus the
 * markdown and llms.txt resources. Schemas are closed (additionalProperties:
 * false) so the Phase 7 check fails if src/agent/api.ts and this file drift.
 */
import { PROFILE, SITE_URL } from '../data/profile';
import { API_VERSION } from './api';

type Schema = Record<string, unknown>;

const str: Schema = { type: 'string' };
const uri: Schema = { type: 'string', format: 'uri' };
const strArr: Schema = { type: 'array', items: str };
const loc: Schema = closed({ en: str, id: str });

/** Object schema where every listed property is required unless named in `optional`. */
function closed(properties: Record<string, Schema>, optional: string[] = []): Schema {
  return {
    type: 'object',
    properties,
    required: Object.keys(properties).filter(k => !optional.includes(k)),
    additionalProperties: false,
  };
}

const affiliation = closed({ name: str, role: str, dateRange: str });

export const SCHEMAS: Record<string, Schema> = {
  Meta: closed(
    { self: uri, site: uri, description: str, docs: uri, updated: { type: 'string', format: 'date' }, version: str },
    ['updated'],
  ),
  Profile: closed(
    {
      id: uri,
      name: str,
      alternateNames: strArr,
      jobTitle: str,
      summary: str,
      oneLiner: str,
      bio: closed({ en: strArr, id: strArr }),
      location: closed({ display: str, locality: str, country: str, remote: { type: 'boolean' } }),
      knowsAbout: strArr,
      worksFor: { type: 'array', items: affiliation },
      pastWork: { type: 'array', items: affiliation },
      education: { type: 'array', items: affiliation },
      credentials: { type: 'array', items: affiliation },
      faq: { type: 'array', items: closed({ question: str, answer: str }) },
      contact: closed({
        email: { type: 'string', format: 'email' },
        linkedin: uri,
        github: uri,
        instagram: uri,
        medium: uri,
        mediumFeed: uri,
      }),
      sameAs: { type: 'array', items: uri },
      image: uri,
      url: uri,
      markdown: uri,
    },
  ),
  Project: closed(
    {
      id: str,
      name: str,
      subtitle: loc,
      summary: { ...str, description: 'What it is, the problem, the stack and results in one paragraph.' },
      description: loc,
      context: str,
      challenge: str,
      tradeoffs: str,
      type: { type: 'string', enum: ['Personal', 'Academic', 'Professional'] },
      status: { type: 'string', enum: ['Active', 'Completed', 'Research'] },
      domains: strArr,
      stack: strArr,
      link: uri,
      image: uri,
      url: { ...uri, description: 'The project card on the home page.' },
      markdown: uri,
    },
    ['link', 'image'],
  ),
  Post: closed(
    {
      id: str,
      title: str,
      url: { ...uri, description: 'Canonical URL of the full article (Medium).' },
      date: { type: 'string', format: 'date', description: 'Publication date.' },
      summary: str,
      excerpt: str,
      tags: strArr,
      publisher: str,
      image: uri,
      markdown: uri,
    },
    ['image'],
  ),
};

SCHEMAS.ProfileResponse = closed({ meta: { $ref: '#/components/schemas/Meta' }, profile: { $ref: '#/components/schemas/Profile' } });
SCHEMAS.ProjectsResponse = closed({
  meta: { $ref: '#/components/schemas/Meta' },
  count: { type: 'integer' },
  projects: { type: 'array', items: { $ref: '#/components/schemas/Project' } },
});
SCHEMAS.PostsResponse = closed({
  meta: { $ref: '#/components/schemas/Meta' },
  count: { type: 'integer' },
  posts: { type: 'array', items: { $ref: '#/components/schemas/Post' } },
});

function jsonGet(operationId: string, summary: string, description: string, schema: string): Schema {
  return {
    get: {
      operationId,
      summary,
      description,
      tags: ['data'],
      responses: {
        '200': { description: 'OK', content: { 'application/json': { schema: { $ref: `#/components/schemas/${schema}` } } } },
      },
    },
  };
}

function textGet(operationId: string, summary: string, mediaType: string): Schema {
  return {
    get: {
      operationId,
      summary,
      tags: ['documents'],
      responses: { '200': { description: 'OK', content: { [mediaType]: { schema: str } } } },
    },
  };
}

export function buildOpenApi() {
  return {
    openapi: '3.1.0',
    info: {
      title: `${PROFILE.name}: site data API`,
      version: API_VERSION,
      summary: `Static, read-only, unauthenticated data about ${PROFILE.name}.`,
      description:
        'Every endpoint is a static file generated at build time from the same source as the website, so it is always consistent with the HTML. ' +
        'No authentication, no rate limits beyond the CDN, CORS open. Responses change only when the site is redeployed.',
      contact: { name: PROFILE.name, url: `${SITE_URL}/agents`, email: PROFILE.email },
    },
    servers: [{ url: SITE_URL }],
    externalDocs: { description: 'For AI agents: what is machine-readable here', url: `${SITE_URL}/agents` },
    tags: [
      { name: 'data', description: 'Structured JSON' },
      { name: 'documents', description: 'Markdown and plain-text documents for language models' },
    ],
    paths: {
      '/api/profile.json': jsonGet('getProfile', 'Profile', 'Name, title, bio, expertise, experience, education, FAQ and contact links.', 'ProfileResponse'),
      '/api/projects.json': jsonGet('listProjects', 'Projects', 'All projects with summary, stack, status and links.', 'ProjectsResponse'),
      '/api/posts.json': jsonGet('listPosts', 'Posts', 'All posts with title, canonical URL, date, summary and tags.', 'PostsResponse'),
      '/llms.txt': textGet('getLlmsTxt', 'llms.txt index (llmstxt.org)', 'text/plain'),
      '/llms-full.txt': textGet('getLlmsFullTxt', 'All content as one markdown document', 'text/plain'),
      '/index.md': textGet('getHomeMarkdown', 'Home page as markdown', 'text/markdown'),
      '/projects/{id}.md': {
        ...textGet('getProjectMarkdown', 'One project as markdown', 'text/markdown'),
        parameters: [{ name: 'id', in: 'path', required: true, schema: str, description: 'Project id from /api/projects.json' }],
      },
      '/writing/{id}.md': {
        ...textGet('getPostMarkdown', 'One post summary as markdown', 'text/markdown'),
        parameters: [{ name: 'id', in: 'path', required: true, schema: str, description: 'Post id from /api/posts.json' }],
      },
    },
    components: { schemas: SCHEMAS },
  };
}
