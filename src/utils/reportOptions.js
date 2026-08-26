import _ from 'lodash';

const TRACKING_DEFAULTS = {
  pull_requests: true,
  recover_commits_from_pull_requests: true,
  pull_requests_require_own_commits: true,
  issues: true,
  issue_roles: ['assignee', 'author'],
  issues_in_code_repositories: false,
  exclude_merge_commits: false,
  export_json: true
};

const MERGE_COMMIT_REGEX = /^Merge (pull request|branch|remote-tracking branch|commit)\b/i;

export function getTrackingOptions(cfg) {
  const tracking = { ...TRACKING_DEFAULTS, ...((cfg && cfg.tracking) || {}) };
  if (!Array.isArray(tracking.issue_roles) || tracking.issue_roles.length === 0) {
    tracking.issue_roles = TRACKING_DEFAULTS.issue_roles;
  }
  return tracking;
}

/**
 * The config end date is a plain 'yyyy-mm-dd'. GitHub reads a bare date as
 * midnight UTC, which silently drops everything done on the last day of the
 * report - so the window is widened to cover the whole end day.
 */
export function getDateWindow(cfg) {
  const start = `${cfg.date_range.start}T00:00:00Z`;
  const end = `${cfg.date_range.end}T23:59:59Z`;
  return {
    start,
    end,
    startMs: Date.parse(start),
    endMs: Date.parse(end)
  };
}

export function isWithinWindow(dateStr, window) {
  if (!dateStr) return false;
  const ms = Date.parse(dateStr);
  return Number.isFinite(ms) && ms >= window.startMs && ms <= window.endMs;
}

export function isAnyWithinWindow(dates, window) {
  return (dates || []).some(date => isWithinWindow(date, window));
}

export function isMergeCommit(message) {
  return MERGE_COMMIT_REGEX.test((message || '').trim());
}

/**
 * Accepts either an array of 'owner/repo' strings or a map
 * { 'owner/repo': 'Display Name' } and always returns the map form.
 * Entries with a null/false value are dropped, which lets config.local.js
 * switch off a repository inherited from config.js.
 */
export function normalizeRepositories(reposConfig) {
  if (Array.isArray(reposConfig)) {
    return Object.fromEntries(reposConfig.map(path => [path, path]));
  }
  if (reposConfig && typeof reposConfig === 'object') {
    return _.pickBy(reposConfig, value => value !== null && value !== false);
  }
  return {};
}

/**
 * Repositories to scan for issues: the dedicated issue trackers, plus the code
 * repositories when `tracking.issues_in_code_repositories` is on.
 */
export function getIssueRepositories(cfg, tracking) {
  const dedicated = normalizeRepositories(cfg.general.issue_repositories);
  if (!tracking.issues_in_code_repositories) return dedicated;
  return { ...normalizeRepositories(cfg.general.repositories), ...dedicated };
}
