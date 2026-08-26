import _ from 'lodash';
import { apiUrl, collectWarning, ghPaginate } from './github.js';
import { getDateWindow, getIssueRepositories, getTrackingOptions, isAnyWithinWindow } from './reportOptions.js';

function rolesFor(issue, author) {
  const roles = [];
  const assignees = issue.assignees && issue.assignees.length
    ? issue.assignees
    : _.compact([issue.assignee]);

  if (assignees.some(user => user && user.login === author)) roles.push('assignee');
  if (issue.user && issue.user.login === author) roles.push('author');

  return roles;
}

async function fetchRepoIssues(repoPath, displayName, cfg, window, tracking) {
  const token = cfg.general.token;
  const author = cfg.general.author;

  const listed = await ghPaginate(apiUrl(`/repos/${repoPath}/issues`), {
    token,
    context: `${repoPath} (issues)`,
    params: { state: 'all', since: window.start, sort: 'updated', direction: 'desc' },
    stopWhen: last => Date.parse(last.updated_at) < window.startMs
  });

  return _.compact(
    listed.map(issue => {
      // this endpoint also returns pull requests - they are reported separately
      if (issue.pull_request) return null;

      const roles = rolesFor(issue, author).filter(role => tracking.issue_roles.includes(role));
      if (roles.length === 0) return null;

      if (!isAnyWithinWindow([issue.created_at, issue.closed_at, issue.updated_at], window)) return null;

      return {
        repository: repoPath,
        displayName,
        number: issue.number,
        title: issue.title,
        url: issue.html_url,
        state: issue.state,
        roles,
        labels: (issue.labels || []).map(label => (typeof label === 'string' ? label : label.name)),
        assignees: (issue.assignees || []).map(user => user.login),
        created_at: issue.created_at,
        closed_at: issue.closed_at,
        updated_at: issue.updated_at
      };
    })
  );
}

export default async function fetchIssues(cfg) {
  const tracking = getTrackingOptions(cfg);
  const window = getDateWindow(cfg);
  const repoMap = getIssueRepositories(cfg, tracking);
  const repoPaths = Object.keys(repoMap);

  if (repoPaths.length === 0) return [];

  console.log(`Fetching issues (${repoPaths.length} repositories)...`);

  const results = await Promise.all(
    repoPaths.map(async path => {
      try {
        return await fetchRepoIssues(path, repoMap[path], cfg, window, tracking);
      } catch (err) {
        collectWarning(err.message);
        return [];
      }
    })
  );

  return _.sortBy(results.flat(), issue => issue.updated_at);
}
