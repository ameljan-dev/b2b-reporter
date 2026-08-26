import _ from 'lodash';
import { apiUrl, collectWarning, ghGet, ghPaginate, normalizeCommits, sleep } from './github.js';
import { getDateWindow, getTrackingOptions, isAnyWithinWindow, normalizeRepositories } from './reportOptions.js';

/**
 * A pull request counts as "worked on in this period" when it was opened,
 * merged, closed or otherwise touched inside the report window.
 */
function touchesWindow(pr, window) {
  return isAnyWithinWindow([pr.created_at, pr.merged_at, pr.closed_at, pr.updated_at], window);
}

function prState(pr) {
  if (pr.merged_at) return 'merged';
  if (pr.draft && pr.state === 'open') return 'draft';
  return pr.state;
}

/**
 * Commits of a merged pull request stay reachable through the pull request
 * even after the branch is deleted - this is what the branch walk in
 * fetchData.js cannot see.
 */
async function fetchPullRequestCommits(repoPath, pr, cfg, window) {
  const token = cfg.general.token;
  const author = cfg.general.author;

  const commits = await ghPaginate(apiUrl(`/repos/${repoPath}/pulls/${pr.number}/commits`), {
    token,
    context: `${repoPath} (PR #${pr.number} commits)`
  });

  const normalized = normalizeCommits(commits, repoPath, 'pull_request');

  // everything authored by me in this pull request, whatever the date - this is
  // what decides whether the pull request is my work at all
  const mineAll = normalized.filter(commit => commit.login === author);

  // only the part that falls inside the report window feeds the commit list
  const mine = mineAll.filter(commit => {
    const ms = Date.parse(commit.date || '');
    return Number.isFinite(ms) && ms >= window.startMs && ms <= window.endMs;
  });

  return { total: commits.length, mineAll, mine };
}

async function fetchRepoPullRequests(repoPath, displayName, cfg, window, tracking) {
  const token = cfg.general.token;
  const author = cfg.general.author;

  const listed = await ghPaginate(apiUrl(`/repos/${repoPath}/pulls`), {
    token,
    context: `${repoPath} (pull requests)`,
    params: { state: 'all', sort: 'updated', direction: 'desc' },
    // the listing is sorted by updated desc, so once a page ends before the
    // report window there is nothing left worth reading
    stopWhen: last => Date.parse(last.updated_at) < window.startMs
  });

  const mine = listed.filter(pr => pr.user && pr.user.login === author && touchesWindow(pr, window));

  const pullRequests = [];
  const recoveredCommits = [];

  for (const pr of mine) {
    const entry = {
      repository: repoPath,
      displayName,
      number: pr.number,
      title: pr.title,
      url: pr.html_url,
      state: prState(pr),
      draft: Boolean(pr.draft),
      base: pr.base && pr.base.ref,
      head: pr.head && pr.head.ref,
      created_at: pr.created_at,
      merged_at: pr.merged_at,
      closed_at: pr.closed_at,
      updated_at: pr.updated_at,
      merged_by: null,
      merged_by_someone_else: false,
      commits_total: null,
      // my commits inside the report window
      commits_mine: 0,
      // my commits in the whole pull request, regardless of date
      commits_mine_all: 0,
      has_own_commits: false
    };

    // the list endpoint does not carry merged_by/additions/deletions, and this
    // is exactly the case the report was missing - who merged the work
    if (pr.merged_at) {
      try {
        const detail = await ghGet(apiUrl(`/repos/${repoPath}/pulls/${pr.number}`), {
          token,
          context: `${repoPath} (PR #${pr.number})`
        });
        const data = detail.data || {};
        entry.merged_by = (data.merged_by && data.merged_by.login) || null;
        entry.merged_by_someone_else = Boolean(entry.merged_by && entry.merged_by !== author);
        entry.additions = data.additions;
        entry.deletions = data.deletions;
        entry.commits_total = data.commits;
      } catch (err) {
        collectWarning(err.message);
      }
    }

    if (tracking.recover_commits_from_pull_requests) {
      try {
        const { total, mineAll, mine: myCommits } = await fetchPullRequestCommits(repoPath, pr, cfg, window);
        entry.commits_total = entry.commits_total ?? total;
        entry.commits_mine = myCommits.length;
        entry.commits_mine_all = mineAll.length;
        entry.has_own_commits = mineAll.length > 0;
        recoveredCommits.push(...myCommits);
      } catch (err) {
        collectWarning(err.message);
      }
      await sleep(10);
    }

    pullRequests.push(entry);
  }

  return { pullRequests, recoveredCommits };
}

export default async function fetchPullRequests(cfg) {
  const tracking = getTrackingOptions(cfg);
  const window = getDateWindow(cfg);
  const repoMap = normalizeRepositories(cfg.general.repositories);
  const repoPaths = Object.keys(repoMap);

  if (repoPaths.length === 0) return { pullRequests: [], recoveredCommits: [] };

  console.log(`Fetching pull requests (${repoPaths.length} repositories)...`);

  const results = await Promise.all(
    repoPaths.map(async path => {
      try {
        return await fetchRepoPullRequests(path, repoMap[path], cfg, window, tracking);
      } catch (err) {
        collectWarning(err.message);
        return { pullRequests: [], recoveredCommits: [] };
      }
    })
  );

  return {
    pullRequests: _.sortBy(results.flatMap(r => r.pullRequests), pr => pr.updated_at),
    recoveredCommits: results.flatMap(r => r.recoveredCommits)
  };
}
