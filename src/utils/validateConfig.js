import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const reportSchema = z.object({
  output_name: z.string().nonempty()
}).refine(obj => obj.output_name, { message: 'either report.template or report.output_name is required' });

const repositoriesRefine = val => {
  if (Array.isArray(val)) {
    return val.length > 0 && val.every(v => typeof v === 'string' && /^[^/]+\/[^/]+$/.test(v));
  }
  if (val && typeof val === 'object') {
    return Object.keys(val).length > 0 && Object.keys(val).every(k => /^[^/]+\/[^/]+$/.test(k));
  }
  return false;
};

const isEmptyCollection = val =>
  (Array.isArray(val) && val.length === 0) ||
  (val && typeof val === 'object' && !Array.isArray(val) && Object.keys(val).length === 0);

const repositoriesMessage = {
  message: 'repositories must be non-empty array of "owner/repo" strings or an object map with keys "owner/repo"'
};

const trackingSchema = z.object({
  pull_requests: z.boolean(),
  recover_commits_from_pull_requests: z.boolean(),
  pull_requests_require_own_commits: z.boolean(),
  issues: z.boolean(),
  issue_roles: z.array(z.enum(['assignee', 'author'])).nonempty(),
  issues_in_code_repositories: z.boolean(),
  exclude_merge_commits: z.boolean(),
  export_json: z.boolean()
}).partial();

const schema = z.object({
  date_range: z.object({
    start: z.string().nonempty().regex(isoDateRegex, 'start must be YYYY-MM-DD'),
    end: z.string().nonempty().regex(isoDateRegex, 'end must be YYYY-MM-DD')
  }),
  general: z.object({
    author: z.string().nonempty(),
    token: z.string().nonempty(),
    repositories: z.any().refine(repositoriesRefine, repositoriesMessage),
    // optional: separate repositories used purely as issue trackers
    issue_repositories: z.any().optional().refine(
      val => val === undefined || val === null || isEmptyCollection(val) || repositoriesRefine(val),
      { message: 'issue_' + repositoriesMessage.message }
    ),
    report: reportSchema,
  }),
  tracking: trackingSchema.optional(),
  translate: z.object({
    city: z.string().nonempty(),
    company_name: z.array(z.string().nonempty()).nonempty(),
    date: z.string().nullable().optional().refine(v => v === null || isoDateRegex.test(v), { message: 'date must be YYYY-MM-DD or null' }),
    title: z.string().nonempty(),
    // %project% is hard-coded in templateHelpers.js and intentionally not configurable
    author_note: z.object({
      text: z.string().nonempty(),
      author_name: z.string().nonempty().optional(),
      author_url: z.string().url().optional()
    }).optional(),
    pull_requests_title: z.string().nonempty().optional(),
    pull_requests_status: z.object({
      merged: z.string().nonempty(),
      closed: z.string().nonempty(),
      open: z.string().nonempty(),
      draft: z.string().nonempty()
    }).partial().optional(),
    pull_requests_contribution: z.string().nonempty().optional(),
    issues_title: z.string().nonempty().optional(),
    issues_status: z.object({
      open: z.string().nonempty(),
      closed: z.string().nonempty()
    }).partial().optional()
  })
});

export default async function checkConfiguration(cfg) {
  try {
    schema.parse(cfg);
    return true;
  } catch (err) {
    if (err instanceof z.ZodError) {
      throw new Error('Configuration validation failed: ' + err.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('; '));
    }
    throw err;
  }
}
