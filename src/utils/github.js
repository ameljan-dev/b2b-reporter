import axios from 'axios';

const API_ROOT = 'https://api.github.com';
const PER_PAGE = 100;
const MAX_ATTEMPTS = 3;
// do not stall the whole report waiting for a rate limit window to reset
const MAX_RATE_LIMIT_WAIT_MS = 90 * 1000;

const warnings = [];

/**
 * Warnings are collected instead of being swallowed, so the report can tell
 * the difference between "no commits" and "we could not reach the repository".
 */
export function collectWarning(message) {
  warnings.push(message);
}

export function getWarnings() {
  return [...warnings];
}

export function clearWarnings() {
  warnings.length = 0;
}

export function apiUrl(pathname) {
  return `${API_ROOT}${pathname}`;
}

export function ghHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (token) headers.Authorization = `token ${token}`;
  return headers;
}

export const sleep = ms => new Promise(res => setTimeout(res, ms));

function rateLimitWait(response) {
  const headers = (response && response.headers) || {};

  const retryAfter = Number(headers['retry-after']);
  if (Number.isFinite(retryAfter) && retryAfter > 0) return retryAfter * 1000;

  const reset = Number(headers['x-ratelimit-reset']);
  if (headers['x-ratelimit-remaining'] === '0' && Number.isFinite(reset)) {
    return Math.max(0, reset * 1000 - Date.now()) + 1000;
  }

  return null;
}

function describeError(err, context) {
  const status = err.response && err.response.status;
  const apiMessage = err.response && err.response.data && err.response.data.message;

  if (status === 401) return new Error(`${context}: 401 - invalid or expired token`);
  if (status === 403) return new Error(`${context}: 403 - no access (token scope) or rate limit exceeded`);
  if (status === 404) return new Error(`${context}: 404 - repository not found or token has no access to it`);
  if (status) return new Error(`${context}: ${status}${apiMessage ? ` - ${apiMessage}` : ''}`);

  return new Error(`${context}: ${err.message}`);
}

export async function ghGet(url, { params = {}, token, context = url } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await axios.get(url, { headers: ghHeaders(token), params });
    } catch (err) {
      const status = err.response && err.response.status;
      const wait = status === 403 || status === 429 ? rateLimitWait(err.response) : null;

      if (wait === null || attempt >= MAX_ATTEMPTS || wait > MAX_RATE_LIMIT_WAIT_MS) {
        throw describeError(err, context);
      }

      console.log(`  ! rate limit hit, waiting ${Math.round(wait / 1000)}s (${context})`);
      await sleep(wait);
    }
  }
}

/**
 * Walks every page of a list endpoint.
 *
 * `stopWhen` receives the last item of a page and lets the caller cut the walk
 * short - useful for endpoints sorted by `updated desc`, where everything past
 * the report start date is irrelevant.
 */
export async function ghPaginate(url, { params = {}, token, context = url, stopWhen, maxPages = 50 } = {}) {
  const items = [];

  for (let page = 1; page <= maxPages; page++) {
    const res = await ghGet(url, { params: { ...params, per_page: PER_PAGE, page }, token, context });
    const batch = Array.isArray(res.data) ? res.data : [];
    items.push(...batch);

    if (batch.length < PER_PAGE) return items;
    if (stopWhen && stopWhen(batch[batch.length - 1])) return items;
  }

  collectWarning(`${context}: stopped after ${maxPages} pages, results may be incomplete`);
  return items;
}

/**
 * Shared commit shape used by both the branch walk and the pull request walk,
 * so both feed the same dedup/grouping pipeline.
 */
export function normalizeCommits(items, repoPath, source = 'branch') {
  return (items || []).map(res => {
    const { commit, html_url, sha, author } = res;
    return {
      repository: repoPath,
      date: commit && commit.author && commit.author.date,
      source,
      sha,
      login: author && author.login,
      data: {
        name: commit && commit.message,
        url: html_url
      }
    };
  });
}
