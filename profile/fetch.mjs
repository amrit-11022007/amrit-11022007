import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const token = process.env.GITHUB_TOKEN?.trim();
if (!token) {
  console.log('No GITHUB_TOKEN found; skipping GitHub fetch. Using existing data or sample data.');
  process.exit(0);
}

const config = JSON.parse(await readFile(configPath, 'utf8'));
const username = config.username;

async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body.slice(0, 500)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

const USER_QUERY = `
  query ($login: String!, $cursor: String) {
    user(login: $login) {
      login
      followers {
        totalCount
      }
      pullRequests {
        totalCount
      }
      issues {
        totalCount
      }
      allRepos: repositories(ownerAffiliations: OWNER) {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
              weekday
            }
          }
        }
      }
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: OWNER
        isFork: false
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          description
          url
          stargazerCount
          forkCount
          primaryLanguage {
            name
            color
          }
          repositoryTopics(first: 10) {
            nodes {
              topic {
                name
              }
            }
          }
          languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

const REPO_QUERY = `
  query ($owner: String!, $name: String!) {
    repository(owner: $owner, name: $name) {
      name
      description
      url
      stargazerCount
      forkCount
      primaryLanguage {
        name
        color
      }
      repositoryTopics(first: 10) {
        nodes {
          topic {
            name
          }
        }
      }
    }
  }
`;

const repos = [];
let cursor = null;
let firstUser = null;

while (true) {
  const data = await graphql(USER_QUERY, { login: username, cursor });
  const user = data.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }
  if (!firstUser) firstUser = user;
  repos.push(...user.repositories.nodes);
  if (!user.repositories.pageInfo.hasNextPage) break;
  cursor = user.repositories.pageInfo.endCursor;
}

const langTotals = new Map();
let stars = 0;
const projectMap = {};

for (const repo of repos) {
  stars += repo.stargazerCount;
  for (const edge of repo.languages?.edges ?? []) {
    const name = edge.node.name;
    const prev = langTotals.get(name) ?? { name, color: edge.node.color || '#D9A10B', size: 0 };
    prev.size += edge.size;
    langTotals.set(name, prev);
  }
  projectMap[repo.name.toLowerCase()] = {
    name: repo.name,
    description: repo.description || '',
    url: repo.url,
    stars: repo.stargazerCount,
    forks: repo.forkCount,
    language: repo.primaryLanguage?.name || '',
    languageColor: repo.primaryLanguage?.color || '',
    topics: (repo.repositoryTopics?.nodes ?? []).map((n) => n.topic.name),
  };
}

// Fetch any configured project repo not already present (e.g. forks or external repos).
for (const proj of config.projects ?? []) {
  const key = proj.repo.toLowerCase();
  if (projectMap[key]) continue;
  try {
    const data = await graphql(REPO_QUERY, { owner: username, name: proj.repo });
    const repo = data.repository;
    if (repo) {
      projectMap[key] = {
        name: repo.name,
        description: repo.description || '',
        url: repo.url,
        stars: repo.stargazerCount,
        forks: repo.forkCount,
        language: repo.primaryLanguage?.name || '',
        languageColor: repo.primaryLanguage?.color || '',
        topics: (repo.repositoryTopics?.nodes ?? []).map((n) => n.topic.name),
      };
    }
  } catch (err) {
    console.warn(`Could not fetch repo metadata for ${username}/${proj.repo}: ${err.message}`);
  }
}

const languages = [...langTotals.values()].sort((a, b) => b.size - a.size);
const totalLanguageSize = languages.reduce((sum, l) => sum + l.size, 0);

const cc = firstUser.contributionsCollection;
const payload = {
  fetchedAt: new Date().toISOString(),
  username: firstUser.login,
  stats: {
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    prs: firstUser.pullRequests.totalCount,
    issues: firstUser.issues.totalCount,
    stars,
    repos: firstUser.allRepos.totalCount,
    followers: firstUser.followers.totalCount,
  },
  calendar: cc.contributionCalendar,
  languages: {
    totalSize: totalLanguageSize,
    items: languages,
  },
  projects: projectMap,
};

await mkdir(outDir, { recursive: true });
await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
console.log(`Saved GitHub data for ${username} to ${path.relative(rootDir, outPath)}`);
console.log(
  `Stats: ${payload.stats.commits} commits, ${payload.stats.prs} PRs, ${payload.stats.issues} issues, ${payload.stats.stars} stars, ${payload.stats.repos} repos, ${payload.stats.followers} followers`
);
