/**
 * Placeholders
 * @start - start date of the report (yyyy-mm-dd format)
 * @end - end date of the report (yyyy-mm-dd format)
 */

const config = {
  /**
   * Date range for fetching
   */
  "date_range": {
    // Start date in 'yyyy-mm-dd' format
    "start": "2026-01-01",
    // End date in 'yyyy-mm-dd' format 
    "end": "2026-01-31"
  },


  /**
   * General configuration
   */
  "general": {
    // GitHub username
    "author": "your-github-login",
    // GitHub personal access token with repo access
    "token": "your-token",
    // List of repositories to fetch commits from, in 'organization/repo' format (e.g., https://github.com/ameljan-dev/b2b-reporter -> "ameljan-dev/b2b-reporter")
    // Key is the repository path, value is the display name for the report
    "repositories": {
      'org/backend-repo': 'Backend',
      'org/frontend-repo': 'Frontend'
    },
    // Repositories used as issue trackers, in 'organization/repo' format.
    // These can be completely different repositories than the ones above - the
    // report looks for issues only here (unless tracking.issues_in_code_repositories is on).
    "issue_repositories": {
      // 'org/tasks': 'Tasks',
      // 'org/support': 'Support'
    },
    // Report configuration
    "report": {
      // Output file name template, placeholders %start% and %end% will be replaced with the date range
      "output_name": "Report %start% - %end%"
    }
  },


  /**
   * What gets tracked besides commits on existing branches.
   * The whole section is optional - these are the defaults.
   */
  "tracking": {
    // Fetch your pull requests from general.repositories
    "pull_requests": true,
    // Put a pull request in the PDF only when it contains commits written by you.
    // Opening a pull request is not enough - it may carry only other people's work.
    "pull_requests_require_own_commits": true,
    // Recover commits through pull requests. This is what brings back work that
    // disappeared because someone else merged your PR and deleted the branch
    // (or squash-merged it under their own name).
    "recover_commits_from_pull_requests": true,
    // Fetch issues from general.issue_repositories
    "issues": true,
    // Which issues count as your work: 'assignee' (assigned to you), 'author' (reported by you)
    "issue_roles": ["assignee", "author"],
    // Also look for issues in general.repositories (the code repositories)
    "issues_in_code_repositories": false,
    // Skip merge commits ("Merge pull request #...") in the PDF
    "exclude_merge_commits": false,
    // Save the full dataset (commits, pull requests, issues, warnings) next to the PDF as .json
    "export_json": true
  },


  /**
   * Translation configuration
   */
  "translate": {
    // City name to be used on the report creation date
    "city": "Warsaw",
    // Specific date for the report creation, in 'yyyy-mm-dd' format. 
    // [WARNING] If null, the current date will be used.
    "date": null,
    // Company information to be displayed in the report header (multiple lines supported)
    "company_name": [
      "Your Company Name",
      "NIP: 1234567890",
    ],
    // Title for the report, placeholders %start% and %end% will be replaced with the date range
    "title": "Statement of Services Provided, %start% - %end%",
    // Author credit at the bottom of the report.
    // %author% becomes a link built from the two fields below.
    // %project% links to the tool itself - it is hard-coded in
    // src/utils/templateHelpers.js and cannot be changed from here.
    "author_note": {
      "text": "Report prepared by %author%, generated with %project%",
      "author_name": "your-github-login",
      "author_url": "https://github.com/your-github-login"
    },
    // Heading of the pull requests chapter in the PDF (skipped when there are none).
    // Supports the %start% and %end% placeholders.
    "pull_requests_title": "Pull requests",
    // Labels used for the pull request status
    "pull_requests_status": {
      "merged": "merged",
      "closed": "closed without merging",
      "open": "open",
      "draft": "draft"
    },
    // Your share in the pull request, placeholders %mine% and %total%
    "pull_requests_contribution": "my commits: %mine% of %total%",
    // Heading of the issues chapter in the PDF (skipped when there are no issues).
    // Supports the %start% and %end% placeholders.
    "issues_title": "Issues",
    // Labels used for the issue status
    "issues_status": {
      "open": "open",
      "closed": "closed"
    }
  }
};

export default config;