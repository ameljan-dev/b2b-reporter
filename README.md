# B2B GitHub Reporter

*I was tired of manually collecting information from GitHub and creating reports... If it helps someone, great!*

**B2B GitHub Reporter** is a Node.js app that fetches commits from as many GitHub repositories as you want, for any date range you need, and spits out a beautiful, ready-to-send PDF report. Perfect for those moments when your client, boss, or accountant asks: “What exactly did you do last month?”

No more copy-pasting, no more Excel acrobatics. Just configure, run, and relax—your B2B reporting is handled. (And yes, it deduplicates, groups, and even lets you customize the company info and city.) 🚀

## What this app does

- Fetches commits from **multiple repositories**.
- Supports repository config as:
  - map: `{ 'owner/repo': 'Display Name in report' }`
- Filters commits by:
  - **author**
  - **date range** (`start`, `end`)
- Scans branches (with pagination) and combines results.
- **Recovers work merged by someone else**: also walks your pull requests and
  pulls commits straight from them, so nothing is lost when a teammate merges
  your PR and deletes the branch, or squash-merges it under their own name.
- **Tracks pull requests**: state, merge date and *who* merged them. They get
  their own PDF chapter, and only pull requests containing commits **written by
  you** are listed — each one stating your share, e.g. `my commits: 2 of 26`.
- **Tracks issues** from separate issue-tracker repositories, by role
  (assigned to you, reported by you), and prints them in the PDF as a separate
  chapter (skipped when there are none).
- Removes duplicates using: `repository + date + commit URL`.
- Groups output by:
  - repository
  - date
- Skips repositories with zero commits in the report.
- Prints commit / pull request / issue counts per repository in console.
- Reports **warnings** instead of silently returning zero when a repository is
  unreachable (bad token scope, missing repo, rate limit).
- Saves the full dataset next to the PDF as `.json`.
- Lets you customize report texts (city, title, company lines, report date).
- Signs the report with a credit line linking to your GitHub profile and to this
  project.

## Attribution

Every generated report carries a link back to this project. That credit lives in
`src/utils/templateHelpers.js` and is deliberately **not** configurable — it
cannot be switched off from `config.js`.

This tool is free. Keeping the credit is the only thing asked in return. If you
fork it, please put your own name next to that line rather than in place of it.

- Generates PDF via [Puppeteer](https://pptr.dev/).


## Quick start

![How to run in terminal](src/assets/b2b-reporter-cmd.PNG)

```bash
npm install
npm start
```

Generated files are saved to `output/` — a `.pdf` report and a `.json` file with
the full dataset (commits, pull requests, issues, warnings).

## Example output

![Sample report preview](src/assets/b2b-report-output.PNG)

## Configuration

Copy `config.example.js` to `config.js` and edit it. `config.js` is gitignored, so your token stays local.

```bash
cp config.example.js config.js
```

### GitHub token (Classic PAT)

1. Open GitHub: **Settings** -> **Developer settings** -> **Personal access tokens** -> **Tokens (classic)**.
2. Click **Generate new token (classic)**.
3. Set token name and expiration.
4. Select scopes:
  - For **private repositories**: select **`repo`** (this includes **Full control of private repositories**).
  - For **public repositories only**: select **`public_repo`**.
5. Generate token, copy it once, and put it in `general.token`.

Notes:
- If your repos are public, `public_repo` is enough.
- `repo` also covers issues in private repositories.
- Without a token, public data may still work, but GitHub API rate limits are much lower.

### Sharing a config without sharing the token

`config.js` is git-ignored, so the token is already safe. If you want to commit
a config anyway (a team-wide repository list, for instance), two mechanisms
override it — both optional, both winning over `config.js`:

- `config.local.js` (git-ignored) — deep-merged on top of `config.js`:

  ```js
  export default {
    general: {
      token: 'ghp_...',
      repositories: {
        'org/private-repo': 'Private repo',
        // set an inherited repo to null to drop it
        'org/old-repo': null
      }
    }
  };
  ```

- the `GITHUB_TOKEN` environment variable.

### Example structure

```js
const config = {
  date_range: {
    start: '2026-01-01',
    end: '2026-01-31'
  },
  general: {
    author: 'your-github-login',
    token: 'your-token',
    repositories: {
      'org/backend-repo': 'Backend',
      'org/frontend-repo': 'Frontend'
    },
    // optional: separate repositories used as issue trackers
    issue_repositories: {
      'org/tasks': 'Tasks',
      'org/support': 'Support'
    },
    report: {
      output_name: 'report %start% - %end%'
    }
  },
  // optional - these are the defaults
  tracking: {
    pull_requests: true,
    recover_commits_from_pull_requests: true,
    // list a pull request only when it holds commits of your own
    pull_requests_require_own_commits: true,
    issues: true,
    issue_roles: ['assignee', 'author'],
    issues_in_code_repositories: false,
    exclude_merge_commits: false,
    export_json: true
  },
  translate: {
    city: 'City',
    date: null,
    company_name: ['Company Name', 'Address line', 'Tax ID'],
    title: 'Services report, %start% - %end%',
    // optional - author credit at the bottom of the report.
    // %project% is hard-coded in src/utils/templateHelpers.js, not configurable.
    author_note: {
      text: 'Report prepared by %author%, generated with %project%',
      author_name: 'your-github-login',
      author_url: 'https://github.com/your-github-login'
    },
    // optional - headings and labels of the extra chapters
    pull_requests_title: 'Pull requests',
    pull_requests_status: {
      merged: 'merged',
      closed: 'closed without merging',
      open: 'open',
      draft: 'draft'
    },
    pull_requests_contribution: 'my commits: %mine% of %total%',
    issues_title: 'Issues',
    issues_status: { open: 'open', closed: 'closed' }
  }
};
```

## Project structure

- `src/index.js` – app entry, config loading (`config.local.js`, `GITHUB_TOKEN`)
- `src/services/reportService.js` – report orchestration
- `src/utils/github.js` – GitHub API client: pagination, rate limits, warnings
- `src/utils/fetchData.js` – commit fetch + dedup + grouping
- `src/utils/fetchPullRequests.js` – pull requests + commits recovered from them
- `src/utils/fetchIssues.js` – issues from the issue-tracker repositories
- `src/utils/reportOptions.js` – date window, tracking defaults, repository map
- `src/utils/templateHelpers.js` – placeholder replacement + HTML fragments
- `src/utils/formatDate.js` – `yyyy-mm-dd` -> `yyyy.mm.dd`
- `src/utils/generateFile.js` – PDF generation
- `src/utils/exportJson.js` – JSON dataset next to the PDF
- `src/utils/validateConfig.js` – config validation
- `src/templates/basic.html` – HTML report template
- `config.example.js` – configuration template (tracked)
- `config.js` – user configuration (gitignored)
- `config.local.js` – optional, git-ignored config overrides
- `output/` – generated reports


## Tech stack

- Node.js (ESM)
- Axios (GitHub API)
- Lodash (grouping/sorting/dedup helpers)
- Zod (config validation)
- Puppeteer (PDF generation)
