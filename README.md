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
- Scans branches and combines results.
- Removes duplicates using: `repository + date + commit URL`.
- Groups output by:
  - repository
  - date
- Skips repositories with zero commits in the report.
- Prints commit counts per repository in console.
- Lets you customize report texts (city, title, company lines, report date).
- Generates PDF via [Puppeteer](https://pptr.dev/).


## Quick start

![How to run in terminal](src/assets/b2b-reporter-cmd.PNG)

```bash
npm install
npm start
```

Generated files are saved to `output/`.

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
5. Generate token, copy it once, and put it in `config.js` as `general.token`.

Notes:
- If your repos are public, `public_repo` is enough.
- Without a token, public data may still work, but GitHub API rate limits are much lower.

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
    report: {
      output_name: 'report %start% - %end%'
    }
  },
  translate: {
    city: 'City',
    date: null,
    company_name: ['Company Name', 'Address line', 'Tax ID'],
    title: 'Services report, %start% - %end%'
  }
};
```

## Project structure

- `src/index.js` – app entry
- `src/services/reportService.js` – report orchestration
- `src/utils/fetchData.js` – GitHub fetch + dedup + grouping
- `src/utils/generateFile.js` – PDF generation
- `src/utils/validateConfig.js` – config validation
- `src/templates/basic.html` – HTML report template
- `config.example.js` – configuration template (tracked)
- `config.js` – user configuration (gitignored)
- `output/` – generated reports
- `src/templates/basic.html` – HTML templates


## Tech stack

- Node.js (ESM)
- Axios (GitHub API)
- Lodash (grouping/sorting/dedup helpers)
- Zod (config validation)
- Puppeteer (PDF generation)
