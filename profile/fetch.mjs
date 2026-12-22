// Reads public GitHub numbers into profile/data/github.json.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { addFiles } from './languages.mjs';

const dir = new URL('.', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('config.json', dir), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set: skipping fetch.');
  process.exit(0);
}
const headers = { Authorization: `Bearer ${token}`, 'User-Agent': 'profile-cards', Accept: 'application/vnd.github+json' };
async function api(path, init = {}) {
  const res = await fetch(`https://api.github.com/${path}`, { ...init, headers });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

const query = `query($login: String!, $after: String) {
  user(login: $login) {
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC) {
      totalCount pageInfo { hasNextPage endCursor } nodes { stargazerCount }
    }
    contributionsCollection { contributionCalendar {
      totalContributions weeks { contributionDays { date contributionCount } }
    } }
  }
}`;
let after = null, user, stars = 0;
do {
  const r = await api('graphql', { method: 'POST', body: JSON.stringify({ query, variables: { login: cfg.username, after } }) });
  if (r.errors) throw new Error(JSON.stringify(r.errors));
  user = r.data.user;
  stars += user.repositories.nodes.reduce((a, n) => a + n.stargazerCount, 0);
  after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
} while (after);

const commits = (await api(`search/commits?q=author:${cfg.username}&per_page=1`)).total_count;
const languages = {};
for (const repo of cfg.languages.repos) {
  try {
    const tree = await api(`repos/${cfg.username}/${repo}/git/trees/HEAD?recursive=1`);
    addFiles(languages, tree.tree.filter((f) => f.type === 'blob'), cfg.languages.excludePaths);
  } catch (e) { console.warn(`Skipping languages for ${repo}: ${e.message}`); }
}
const cal = user.contributionsCollection.contributionCalendar;
await mkdir(new URL('data/', dir), { recursive: true });
await writeFile(new URL('data/github.json', dir), JSON.stringify({
  commits, stars, languages,
  pullRequests: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  repos: user.repositories.totalCount,
  followers: user.followers.totalCount,
  contributions: cal.totalContributions,
  days: cal.weeks.flatMap((w) => w.contributionDays.map((d) => [d.date, d.contributionCount])),
}, null, 1));
console.log('Saved profile/data/github.json');
