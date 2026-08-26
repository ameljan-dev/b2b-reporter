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
    // Report configuration
    "report": {
      // Output file name template, placeholders %start% and %end% will be replaced with the date range
      "output_name": "Report %start% - %end%"
    }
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
  }
};

export default config;