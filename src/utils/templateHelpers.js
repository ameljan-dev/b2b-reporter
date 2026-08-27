import formatDate from './formatDate.js';
import _ from 'lodash';

const ISSUES_TITLE_DEFAULT = 'Issues';
const ISSUE_STATUS_DEFAULT = { open: 'open', closed: 'closed' };

const PULL_REQUESTS_TITLE_DEFAULT = 'Pull requests';
const PULL_REQUEST_STATUS_DEFAULT = {
  merged: 'merged',
  closed: 'closed without merging',
  open: 'open',
  draft: 'draft'
};
const PULL_REQUEST_CONTRIBUTION_DEFAULT = 'my commits: %mine% of %total%';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------------------------------------------------------------------------
 * PROJECT ATTRIBUTION - PLEASE LEAVE THIS IN PLACE
 *
 * B2B GitHub Reporter was written by Łukasz Ameljan (ameljan-dev) and is given
 * away for free. Every generated report credits the project, and that credit is
 * hard-coded here on purpose: it deliberately cannot be changed or removed
 * through the config file, so the work cannot be quietly passed off as someone
 * else's.
 *
 * If you fork or reuse this code, put your own name NEXT TO this credit rather
 * than in place of it. Removing it is the one thing asked of you in return for
 * a tool you did not have to pay for.
 * ------------------------------------------------------------------------- */
const PROJECT_NAME = 'B2B GitHub Reporter';
const PROJECT_URL = 'https://github.com/ameljan-dev/b2b-reporter';
const PROJECT_CREDIT_DEFAULT = 'Generated with %project%';

/**
 * Author / project credit printed at the bottom of the report.
 *
 * `translate.author_note` controls who the report says prepared it (`%author%`)
 * and the wording around it. `%project%` always resolves to the constants above
 * and is appended anyway if the configured text leaves it out.
 *
 * The text is escaped before the links are put in, so a stray `<` in it cannot
 * break the markup.
 */
export function buildAuthorNoteHtml(config) {
  const note = (config && config.translate && config.translate.author_note) || {};

  const projectLink = `<a href="${PROJECT_URL}">${escapeHtml(PROJECT_NAME)}</a>`;
  const authorLink = note.author_url
    ? `<a href="${escapeHtml(note.author_url)}">${escapeHtml(note.author_name || note.author_url)}</a>`
    : escapeHtml(note.author_name || '');

  const replacements = { '%author%': authorLink, '%project%': projectLink };

  let html = replacePlaceholders(escapeHtml(note.text || PROJECT_CREDIT_DEFAULT), replacements);

  // the project credit is not optional - restore it if the configured text drops it
  if (!html.includes(PROJECT_URL)) {
    html += ` &middot; ${replacePlaceholders(PROJECT_CREDIT_DEFAULT, replacements)}`;
  }

  return `<section class="author-note">${html}</section>`;
}

export function replacePlaceholders(template, replacements) {
  return Object.entries(replacements).reduce(
    (result, [placeholder, value]) => result.replaceAll(placeholder, value),
    template
  );
}

export function getDateRangeReplacements(config) {
  return {
    '%start%': formatDate(config.date_range.start),
    '%end%': formatDate(config.date_range.end)
  };
}

export function buildCompanyInfoHtml(companyInfoLines = []) {
  return companyInfoLines.map(line => `<p>${line}</p>`).join('');
}

export function buildCommitsListHtml(data = []) {
  return _.toPairs(data)
    .map(([repo, groups]) => {
      const groupsArr = groups || [];
      const total = _.sumBy(groupsArr, group => (group.commits && group.commits.length) || 0);
      if (total === 0) return '';
      const repoHeader = `<h3>${repo}</h3>`;
      const groupsHtml = (groups || []).map(group => {
        const dateLabel = formatDate((group.date || '').slice(0, 10));
        const commitsHtml = (group.commits || [])
          .map(c => {
            const message = c.data?.name || c.data?.message || '';
            const url = c.data?.url || c.data?.html_url || '#';
            return `<li><a href="${escapeHtml(url)}">${escapeHtml(message)}</a></li>`;
          })
          .join('');
        return `<section class="date-group"><h4>${dateLabel}</h4><ul>${commitsHtml}</ul></section>`;
      }).join('');
      return `<section class="repo-block">${repoHeader}${groupsHtml}</section>`;
    })
    .join('');
}

/**
 * Pull requests chapter. Only pull requests carrying commits of your own are
 * passed in by the caller - the report must never claim someone else's work.
 * Each entry states how many of the commits were yours.
 */
export function buildPullRequestsSectionHtml(pullRequests = [], config) {
  if (!pullRequests || pullRequests.length === 0) return '';

  const translate = (config && config.translate) || {};
  const status = { ...PULL_REQUEST_STATUS_DEFAULT, ...(translate.pull_requests_status || {}) };
  const contributionTemplate = translate.pull_requests_contribution || PULL_REQUEST_CONTRIBUTION_DEFAULT;
  const title = replacePlaceholders(
    translate.pull_requests_title || PULL_REQUESTS_TITLE_DEFAULT,
    getDateRangeReplacements(config)
  );

  const effectiveDate = pr => pr.merged_at || pr.closed_at || pr.created_at;

  const byRepo = _.groupBy(pullRequests, pr => pr.displayName || pr.repository);

  const reposHtml = _.toPairs(byRepo)
    .map(([repo, list]) => {
      const itemsHtml = _.sortBy(list, effectiveDate)
        .map(pr => {
          const date = effectiveDate(pr);
          const dateLabel = date ? ` ${formatDate(date.slice(0, 10))}` : '';

          let state;
          if (pr.state === 'merged') state = `${status.merged}${dateLabel}`;
          else if (pr.state === 'closed') state = `${status.closed}${dateLabel}`;
          else if (pr.state === 'draft') state = status.draft;
          else state = status.open;

          const contribution = replacePlaceholders(contributionTemplate, {
            '%mine%': pr.commits_mine_all,
            '%total%': pr.commits_total ?? pr.commits_mine_all
          });

          return `<li><a href="${escapeHtml(pr.url)}">#${pr.number} ${escapeHtml(pr.title)}</a>`
            + ` <span class="issue-state">- ${escapeHtml(state)}, ${escapeHtml(contribution)}</span></li>`;
        })
        .join('');
      return `<section class="repo-block"><h3>${escapeHtml(repo)}</h3><ul>${itemsHtml}</ul></section>`;
    })
    .join('');

  return `<section><h2>${escapeHtml(title)}</h2><div class="report-list">${reposHtml}</div></section>`;
}

/**
 * Issues chapter, rendered after the commits. Returns an empty string when
 * there is nothing to show, so the PDF stays exactly as before.
 */
export function buildIssuesSectionHtml(issues = [], config) {
  if (!issues || issues.length === 0) return '';

  const translate = (config && config.translate) || {};
  const status = { ...ISSUE_STATUS_DEFAULT, ...(translate.issues_status || {}) };
  const title = replacePlaceholders(
    translate.issues_title || ISSUES_TITLE_DEFAULT,
    getDateRangeReplacements(config)
  );

  const byRepo = _.groupBy(issues, issue => issue.displayName || issue.repository);

  const reposHtml = _.toPairs(byRepo)
    .map(([repo, list]) => {
      const itemsHtml = _.sortBy(list, issue => issue.number)
        .map(issue => {
          const state = issue.state === 'closed'
            ? `${status.closed}${issue.closed_at ? ` ${formatDate(issue.closed_at.slice(0, 10))}` : ''}`
            : status.open;
          return `<li><a href="${escapeHtml(issue.url)}">#${issue.number} ${escapeHtml(issue.title)}</a>`
            + ` <span class="issue-state">- ${escapeHtml(state)}</span></li>`;
        })
        .join('');
      return `<section class="repo-block"><h3>${escapeHtml(repo)}</h3><ul>${itemsHtml}</ul></section>`;
    })
    .join('');

  return `<section><h2>${escapeHtml(title)}</h2><div class="report-list">${reposHtml}</div></section>`;
}

export function getOutputName(config) {
  return replacePlaceholders(
    config.general.report.output_name,
    getDateRangeReplacements(config)
  );
}
