import _ from 'lodash';
import { apiUrl, collectWarning, ghGet, ghPaginate, normalizeCommits, sleep } from './github.js';
import { getDateWindow, getTrackingOptions, isMergeCommit, normalizeRepositories } from './reportOptions.js';

export async function getBranches(repo_path, token) {
  const branches = await ghPaginate(apiUrl(`/repos/${repo_path}/branches`), {
    token,
    context: repo_path
  });

  return _.chain(branches)
    .map('commit.sha')
    .compact()
    .uniq()
    .value();
}

/**
 * Refs to walk for a repository: every branch head plus the default branch by
 * name, so the report still has a starting point if the branch listing fails
 * or is incomplete.
 */
async function collectRefs(repo_path, token) {
  let defaultBranch = null;
  try {
    const res = await ghGet(apiUrl(`/repos/${repo_path}`), { token, context: repo_path });
    defaultBranch = res.data && res.data.default_branch;
  } catch (err) {
    collectWarning(err.message);
  }

  let branches = [];
  try {
    branches = await getBranches(repo_path, token);
  } catch (err) {
    collectWarning(err.message);
  }

  return _.compact(_.uniq([defaultBranch, ...branches]));
}

async function request(repo_path, cfg, window) {
  const token = cfg.general && cfg.general.token;
  const refs = await collectRefs(repo_path, token);
  if (refs.length === 0) return [];

  const url = apiUrl(`/repos/${repo_path}/commits`);

  // sequential requests with small delay to avoid hitting rate limits
  const results = [];
  for (const ref of refs) {
    try {
      const commits = await ghPaginate(url, {
        token,
        context: `${repo_path} (ref ${ref})`,
        params: {
          author: cfg.general && cfg.general.author,
          since: window.start,
          until: window.end,
          sha: ref
        }
      });
      results.push(...normalizeCommits(commits, repo_path));
      await sleep(10); // small delay between requests
    } catch (err) {
      collectWarning(err.message);
    }
  }

  return results;
}

/**
 * @param {object} cfg           full configuration
 * @param {Array}  extraCommits  commits recovered elsewhere (e.g. from pull
 *                               requests whose branch has since been deleted)
 */
export default async function fetchData(cfg, extraCommits = []) {
  if (!cfg) throw new Error('Configuration is required');

  const tracking = getTrackingOptions(cfg);
  const window = getDateWindow(cfg);
  const repoMap = normalizeRepositories(cfg.general.repositories);
  const repoPaths = Object.keys(repoMap);

  if (repoPaths.length === 0) return {};

  console.log(`Fetching data for repositories (${repoPaths.length})...`);
  const nested = await Promise.all(repoPaths.map(path => request(path, cfg, window)));

  // branch commits first, so a commit found on a live branch wins the dedup
  // over the same commit seen through a pull request
  let flat = [...nested.flat(), ...extraCommits];

  if (tracking.exclude_merge_commits) {
    flat = flat.filter(item => !isMergeCommit(item.data && item.data.name));
  }

  // remove duplicates with the same repository + date + url
  const deduped = _.uniqBy(flat, item => {
    const url = item.data?.url || item.data?.html_url || '';
    const date = item.date || '';
    return `${item.repository}||${date}||${url}`;
  });

  const byRepo = _.groupBy(deduped, 'repository');

  const result = _.mapValues(byRepo, items => {
    const byDate = _.groupBy(items, item => (item.date || '').slice(0, 10));
    const sortedDates = _.sortBy(Object.keys(byDate), date => new Date(date));
    return sortedDates.map(date => ({
      date,
      commits: _.sortBy(byDate[date], commit => new Date(commit.date))
    }));
  });

  // Map repository paths to display names when config provided as object
  const mapped = _.fromPairs(
    _.map(_.toPairs(result), ([repoPath, groups]) => [repoMap[repoPath] || repoPath, groups])
  );

  // Ensure repos with no commits are present with empty groups
  _.forEach(repoPaths, path => {
    const display = repoMap[path] || path;
    if (!_.has(mapped, display)) {
      mapped[display] = [];
    }
  });

  return mapped;
}
