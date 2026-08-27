# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project uses [Semantic Versioning](https://semver.org/).

## [1.0.4] - 2026-08-26

### Added

- Credit line at the bottom of the report. `translate.author_note` sets who
  prepared it (`%author%`) and the wording; `%project%` links back to this
  project. Both become real clickable annotations in the PDF.
- The project credit is hard-coded in `src/utils/templateHelpers.js` and cannot
  be changed or removed through the config: it is restored even when the
  configured text leaves `%project%` out, and it is printed even when
  `translate.author_note` is absent entirely.

### Fixed

- Words in the PDF ran together — `Łukasz Ameljan` printed as `ŁukaszAmeljan`.
  Arial kerns the pair "space + A" negatively and at small sizes that kern
  consumes the whole space, so any word starting with `A` stuck to the previous
  one (a commit message `fix Auth bug` had the same problem). Kerning is now off
  document-wide; `font-feature-settings: "kern" 0` does not help, only
  `font-kerning: none` does.
- Copying text out of the PDF produced broken words such as `przygotow ał` and
  `w ygenerow any`. At `font-size: 11px` (8.25pt) Arial's hinted glyph advances
  drift far enough from the font metrics that Chrome writes every glyph as its
  own positioned operator, and PDF readers reconstruct word breaks from the
  gaps. The credit line now uses 12px, which keeps whole words in one run.

## [1.0.3] - 2026-08-26

Work that other people merged used to disappear from the report. This release
tracks what you did on GitHub rather than what happens to still be sitting on a
branch, and adds pull requests and issues to the report.

### Added

- **Commit recovery through pull requests.** Commits are now also read from your
  pull requests via `/pulls/{n}/commits`, which keeps working after the branch
  is deleted or the pull request is squash-merged under someone else's name.
  Recovered commits join the normal dedup pipeline, so nothing is listed twice.
- **Pull request chapter in the PDF.** State, date and your share of the commits
  (`my commits: 2 of 26`). Only pull requests containing commits **written by
  you** are listed — authoring a pull request full of other people's work does
  not put it in the report. Controlled by
  `tracking.pull_requests_require_own_commits` (on by default).
- **Issue tracking** from repositories used purely as issue trackers, configured
  in `general.issue_repositories`. Issues count as yours when you are the
  assignee or the reporter (`tracking.issue_roles`), and get their own PDF
  chapter.
- **`tracking` config section** — every new behaviour is optional and switchable:
  `pull_requests`, `pull_requests_require_own_commits`,
  `recover_commits_from_pull_requests`, `issues`, `issue_roles`,
  `issues_in_code_repositories`, `exclude_merge_commits`, `export_json`.
- **Chapter labels in `translate`** — `pull_requests_title`,
  `pull_requests_status`, `pull_requests_contribution`, `issues_title`,
  `issues_status`.
- **JSON dataset** written next to the PDF: commits, pull requests (including
  `merged_by`, additions/deletions), issues and warnings.
- **Warnings.** An unreachable repository is reported instead of silently
  counting as zero commits, and the console prints a summary of pull requests
  and issues per repository.
- **`config.local.js` and `GITHUB_TOKEN`** as overrides for `config.js`, so a
  committed config never has to carry a token. Setting a repository to `null` in
  `config.local.js` drops it from an inherited list.
- **`src/utils/github.js`** — shared API client with pagination, rate-limit
  back-off honouring `retry-after` / `x-ratelimit-reset`, and error messages
  naming the repository that failed.

### Fixed

- **Commits were capped at 30 per branch and 100 branches per repository.** The
  commit and branch listings had no pagination, so longer date ranges were
  silently truncated.
- **The last day of the report range was missing.** GitHub reads a bare
  `yyyy-mm-dd` as midnight UTC, so `end` excluded everything done that day. The
  window now runs to `23:59:59Z`.
- **API errors were swallowed.** A 403, 404 or rate-limit response produced an
  empty repository with no indication anything went wrong.
- **Commit messages and titles were injected into the PDF unescaped**, so a `<`
  or `&` corrupted the page markup.
- **`$&` and `$1` inside a commit message were treated as replacement patterns**
  when filling the template placeholders.
- Invalid markup in the template: repository `<section>` blocks were nested
  inside a `<ul>`.

### Changed

- The default branch is always included in the branch walk, so a repository
  still reports something if the branch listing is incomplete.

## [1.0.2] - 2026-08

Initial release: commits from multiple repositories, filtered by author and date
range, deduplicated, grouped by repository and day, rendered to a PDF.

[1.0.1]: https://github.com/ameljan-dev/b2b-reporter/releases/tag/v1.0.1
[1.0.0]: https://github.com/ameljan-dev/b2b-reporter/releases/tag/v1.0.0
