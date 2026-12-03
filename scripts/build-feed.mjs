// Builds docs/feed.xml (RSS 2.0) from open issues labelled "pick".
// Only issues opened by the repository owner or a member count, so a stranger
// opening an issue on a public repo can never get into the feed.
// Close an issue to take the item out of the feed.
import { writeFileSync } from 'node:fs';

const SITE = 'https://aicomplianceradar.com';
const TITLE = 'AI Compliance Radar News';
const DESCRIPTION = 'AI rules news picked and checked by Johann Baard: EU AI Act, NIST AI RMF and US state AI laws.';
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

const repo = process.env.REPO;
const token = process.env.GITHUB_TOKEN;
if (!repo || !token) throw new Error('REPO and GITHUB_TOKEN are required');

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// Issue forms write "### Label\n\nvalue" blocks.
function field(body, label) {
  const re = new RegExp(`###\\s*${label}\\s*\\n+([\\s\\S]*?)(?=\\n###\\s|$)`, 'i');
  const m = String(body || '').match(re);
  const v = m ? m[1].trim() : '';
  return v === '_No response_' ? '' : v;
}

const res = await fetch(`https://api.github.com/repos/${repo}/issues?labels=pick&state=open&per_page=50&sort=created&direction=desc`, {
  headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
});
if (!res.ok) throw new Error(`GitHub API ${res.status}`);
const issues = (await res.json()).filter((i) => !i.pull_request && TRUSTED.has(i.author_association));

const items = issues.slice(0, 30).map((i) => {
  const link = field(i.body, 'Link') || SITE;
  const why = field(i.body, 'Why it matters');
  const text = `${why ? why + ' ' : ''}Check where your AI product stands with a free scan: ${SITE}`;
  return [
    '<item>',
    `  <title>${esc(i.title)}</title>`,
    `  <link>${esc(link)}</link>`,
    `  <guid isPermaLink="false">radar-news-${i.number}</guid>`,
    `  <pubDate>${new Date(i.created_at).toUTCString()}</pubDate>`,
    `  <description>${esc(text)}</description>`,
    '</item>',
  ].join('\n');
});

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<rss version="2.0">',
  '<channel>',
  `  <title>${esc(TITLE)}</title>`,
  `  <link>${SITE}</link>`,
  `  <description>${esc(DESCRIPTION)}</description>`,
  '  <language>en</language>',
  ...items,
  '</channel>',
  '</rss>',
  '',
].join('\n');

writeFileSync('docs/feed.xml', xml);
console.log(`feed.xml written with ${items.length} item(s)`);
