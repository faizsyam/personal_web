/**
 * A2A-style agent card, served at /.well-known/agent.json and, under the
 * name the current A2A spec uses, /.well-known/agent-card.json.
 *
 * Honest about what it is: this site is static. There is no A2A task
 * endpoint yet, so `url` points at the data API and every "skill" is a
 * read-only resource an agent can fetch directly.
 */
import { PROFILE, SITE_URL } from '../data/profile';
import { API_VERSION } from './api';

export function buildAgentCard() {
  const u = (p: string) => `${SITE_URL}${p}`;
  return {
    protocolVersion: '0.3.0',
    name: `${PROFILE.name}: personal site`,
    description:
      `Machine-readable home of ${PROFILE.name}, ${PROFILE.jobTitle}. Static and read-only: ` +
      'fetch the resources below over plain HTTPS GET. There is no A2A task endpoint yet; an MCP server and an "Ask my site" agent are planned (see documentationUrl).',
    url: u('/api/'),
    preferredTransport: 'HTTP+JSON',
    version: API_VERSION,
    provider: { organization: PROFILE.name, url: `${SITE_URL}/` },
    iconUrl: PROFILE.image,
    documentationUrl: u('/agents'),
    capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false },
    defaultInputModes: ['text/plain'],
    defaultOutputModes: ['application/json', 'text/markdown', 'text/plain'],
    skills: [
      {
        id: 'profile',
        name: 'Who is Faiz?',
        description: `Profile of ${PROFILE.name}: title, bio, expertise, experience, education, FAQ, contact. GET ${u('/api/profile.json')}`,
        tags: ['profile', 'bio', 'contact'],
        examples: [`Who is ${PROFILE.name}?`, 'How do I contact Faiz?'],
        outputModes: ['application/json'],
      },
      {
        id: 'projects',
        name: 'Projects',
        description: `Every project with summary, stack, status and links. GET ${u('/api/projects.json')}`,
        tags: ['projects', 'portfolio', 'ai-agents'],
        examples: ['What has Faiz built?', 'Which projects use LLM agents?'],
        outputModes: ['application/json'],
      },
      {
        id: 'posts',
        name: 'Writing',
        description: `Every post with title, canonical Medium URL, date, summary and tags. GET ${u('/api/posts.json')}`,
        tags: ['writing', 'essays', 'medium'],
        examples: ['What does Faiz write about?'],
        outputModes: ['application/json'],
      },
      {
        id: 'llms-txt',
        name: 'Full content for language models',
        description: `llms.txt index (${u('/llms.txt')}), everything in one file (${u('/llms-full.txt')}), and a markdown twin of every page and item.`,
        tags: ['llms.txt', 'markdown'],
        outputModes: ['text/markdown', 'text/plain'],
      },
    ],
    // Not part of the A2A schema: direct links for agents that do not speak A2A.
    links: {
      website: `${SITE_URL}/`,
      agentsPage: u('/agents'),
      llmsTxt: u('/llms.txt'),
      llmsFullTxt: u('/llms-full.txt'),
      openapi: u('/openapi.json'),
      api: { profile: u('/api/profile.json'), projects: u('/api/projects.json'), posts: u('/api/posts.json') },
      sitemap: u('/sitemap.xml'),
    },
  };
}
