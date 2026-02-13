import axios from 'axios';
import _ from 'lodash';

export async function getBranches(repo_path, token) {
  const url = `https://api.github.com/repos/${repo_path}/branches?per_page=100`;
  const res = await axios.get(url, {
    headers: {
      Authorization: token ? `token ${token}` : undefined,
      Accept: 'application/vnd.github.v3+json'
    }
  });

  return _.chain(res.data || [])
    .map('commit.sha')
    .compact()
    .value();
}

async function request(repo_path, cfg) {
  const branchesSha = await getBranches(repo_path, cfg.general.token);
  if (!branchesSha || branchesSha.length === 0) return [];

  const url = `https://api.github.com/repos/${repo_path}/commits`;

  // sequential requests with small delay to avoid hitting rate limits
  const results = [];
  const sleep = ms => new Promise(res => setTimeout(res, ms));
  for (const sha of branchesSha) {
    try {
      const res = await axios.get(url, {
        headers: {
          Authorization: cfg.general && cfg.general.token ? `token ${cfg.general.token}` : undefined,
          Accept: 'application/vnd.github.v3+json'
        },
        params: {
          author: cfg.general && cfg.general.author,
          since: cfg.date_range && cfg.date_range.start,
          until: cfg.date_range && cfg.date_range.end,
          sha
        }
      });
      results.push(...parseResponse(res, repo_path));
      await sleep(10); // small delay between requests
    } catch (e) {
      // ignore individual request errors but continue
    }
  }

  return results;
}

function parseResponse(response, path) {
  return (response.data || []).map(res => {
    const { commit, html_url } = res;
    return {
      repository: path,
      date: commit && commit.author && commit.author.date,
      data: {
        name: commit && commit.message,
        url: html_url
      }
    };
  });
}

export default async function fetchData(cfg) {
  if (!cfg) throw new Error('Configuration is required');

  const reposConfig = cfg.general.repositories || [];
  // support both array of repo paths or object map { 'owner/repo': 'Display Name' }
  let repoMap = {};
  let repoPaths = [];
  if (Array.isArray(reposConfig)) {
    repoPaths = reposConfig;
    repoMap = Object.fromEntries(repoPaths.map(p => [p, p]));
  } else if (reposConfig && typeof reposConfig === 'object') {
    repoMap = reposConfig;
    repoPaths = Object.keys(repoMap);
  }

  if (repoPaths.length === 0) return {};

  console.log(`Fetching data for repositories (${repoPaths.length})...`);
  const nested = await Promise.all(repoPaths.map(path => request(path, cfg)));
  const flat = nested.flat();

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