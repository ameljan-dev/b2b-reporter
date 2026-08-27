import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import _ from 'lodash';
import fetchData from '../utils/fetchData.js';
import fetchPullRequests from '../utils/fetchPullRequests.js';
import fetchIssues from '../utils/fetchIssues.js';
import generateFileFromHtml from '../utils/generateFile.js';
import exportJson from '../utils/exportJson.js';
import formatDate from '../utils/formatDate.js';
import { clearWarnings, collectWarning, getWarnings } from '../utils/github.js';
import { getTrackingOptions } from '../utils/reportOptions.js';
import {
  replacePlaceholders,
  getDateRangeReplacements,
  buildCompanyInfoHtml,
  buildAuthorNoteHtml,
  buildCommitsListHtml,
  buildIssuesSectionHtml,
  buildPullRequestsSectionHtml,
  getOutputName
} from '../utils/templateHelpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Pull requests that go into the PDF: only the ones you actually committed to.
 * Authoring a pull request is not enough - it may carry nothing but other
 * people's commits, and the report must not present that as your work.
 */
function selectReportedPullRequests(pullRequests, tracking) {
  if (!tracking.pull_requests_require_own_commits) return pullRequests;

  if (!tracking.recover_commits_from_pull_requests) {
    collectWarning(
      'tracking.pull_requests_require_own_commits needs recover_commits_from_pull_requests ' +
      'to know who wrote the commits - all your pull requests were listed instead'
    );
    return pullRequests;
  }

  return pullRequests.filter(pr => pr.has_own_commits);
}

function renderReportHtml(template, data, pullRequests, issues, config) {
  const reportDate = formatDate(config.translate.date || new Date().toISOString().slice(0, 10));
  const title = replacePlaceholders(config.translate.title, getDateRangeReplacements(config));

  // replacements are passed as functions so that `$&`, `$1` and friends inside
  // commit messages or issue titles are not treated as replacement patterns
  return template
    .replace('{{file_name}}', () => getOutputName(config))
    .replace('{{city}}', () => config.translate.city)
    .replace('{{reportDate}}', () => reportDate)
    .replace('{{companyInfo}}', () => buildCompanyInfoHtml(config.translate.company_name))
    .replace('{{title}}', () => title)
    .replace('{{commitsList}}', () => buildCommitsListHtml(data))
    .replace('{{pullRequestsSection}}', () => buildPullRequestsSectionHtml(pullRequests, config))
    .replace('{{issuesSection}}', () => buildIssuesSectionHtml(issues, config))
    .replace('{{authorNote}}', () => buildAuthorNoteHtml(config))
}

function logCommitCounts(data) {
  console.log('\nCommit counts by repository:');
  _.forEach(data, (groups, repo) => {
    const commits = _.flatMap(groups || [], group => group.commits || []);
    const recovered = commits.filter(commit => commit.source === 'pull_request').length;
    const suffix = recovered > 0 ? ` (${recovered} recovered from pull requests)` : '';
    console.log(`- ${repo}: ${commits.length}${suffix}`);
  });
}

function logPullRequests(pullRequests, reportedPullRequests) {
  if (pullRequests.length === 0) return;

  const reported = new Set(reportedPullRequests);

  console.log('\nPull requests:');
  _.forEach(_.groupBy(pullRequests, 'displayName'), (list, repo) => {
    const merged = list.filter(pr => pr.state === 'merged');
    const byOthers = merged.filter(pr => pr.merged_by_someone_else).length;
    const open = list.filter(pr => pr.state === 'open' || pr.state === 'draft').length;
    const skipped = list.filter(pr => !reported.has(pr)).length;
    const details = [`merged ${merged.length}`, `open ${open}`];
    if (byOthers > 0) details.push(`merged by someone else ${byOthers}`);
    if (skipped > 0) details.push(`${skipped} skipped in PDF - no commits of yours`);
    console.log(`- ${repo}: ${list.length} (${details.join(', ')})`);
  });
}

function logIssues(issues) {
  if (issues.length === 0) return;

  console.log('\nIssues:');
  _.forEach(_.groupBy(issues, 'displayName'), (list, repo) => {
    const assignee = list.filter(issue => issue.roles.includes('assignee')).length;
    const author = list.filter(issue => issue.roles.includes('author')).length;
    const closed = list.filter(issue => issue.state === 'closed').length;
    console.log(`- ${repo}: ${list.length} (assignee ${assignee}, author ${author}, closed ${closed})`);
  });
}

function logWarnings(warnings) {
  if (warnings.length === 0) return;

  console.log('\nWarnings (data may be incomplete):');
  _.forEach(_.uniq(warnings), warning => console.log(`- ${warning}`));
}

export default async function generateReport(config) {
  clearWarnings();

  const tracking = getTrackingOptions(config);

  const issuesPromise = tracking.issues
    ? fetchIssues(config).catch(err => {
        collectWarning(err.message);
        return [];
      })
    : Promise.resolve([]);

  const pullRequestData = tracking.pull_requests
    ? await fetchPullRequests(config).catch(err => {
        collectWarning(err.message);
        return { pullRequests: [], recoveredCommits: [] };
      })
    : { pullRequests: [], recoveredCommits: [] };

  const recoveredCommits = tracking.recover_commits_from_pull_requests
    ? pullRequestData.recoveredCommits
    : [];

  const data = await fetchData(config, recoveredCommits);
  const issues = await issuesPromise;

  const reportedPullRequests = selectReportedPullRequests(pullRequestData.pullRequests, tracking);

  // Console summary
  logCommitCounts(data);
  logPullRequests(pullRequestData.pullRequests, reportedPullRequests);
  logIssues(issues);

  const templatePath = path.resolve(__dirname, '../templates/basic.html');
  const template = fs.readFileSync(templatePath, 'utf8');
  const html = renderReportHtml(template, data, reportedPullRequests, issues, config);
  const outputName = getOutputName(config);

  await generateFileFromHtml(html, `${outputName}.pdf`);

  if (tracking.export_json) {
    const jsonPath = exportJson(
      {
        meta: {
          author: config.general.author,
          date_range: config.date_range,
          generated_at: new Date().toISOString()
        },
        commits: data,
        pull_requests: pullRequestData.pullRequests,
        issues,
        warnings: _.uniq(getWarnings())
      },
      `${outputName}.json`
    );
    console.log('- Data at:', jsonPath + '\n');
  }

  logWarnings(getWarnings());
}
