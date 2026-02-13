import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const reportSchema = z.object({
  output_name: z.string().nonempty()
}).refine(obj => obj.output_name, { message: 'either report.template or report.output_name is required' });

const schema = z.object({
  date_range: z.object({
    start: z.string().nonempty().regex(isoDateRegex, 'start must be YYYY-MM-DD'),
    end: z.string().nonempty().regex(isoDateRegex, 'end must be YYYY-MM-DD')
  }),
  general: z.object({
    author: z.string().nonempty(),
    token: z.string().nonempty(),
      repositories: z.any().refine(val => {
        if (Array.isArray(val)) {
          return val.length > 0 && val.every(v => typeof v === 'string' && /^[^/]+\/[^/]+$/.test(v));
        }
        if (val && typeof val === 'object') {
          return Object.keys(val).length > 0 && Object.keys(val).every(k => /^[^/]+\/[^/]+$/.test(k));
        }
        return false;
      }, { message: 'repositories must be non-empty array of "owner/repo" strings or an object map with keys "owner/repo"' }),
    report: reportSchema,
  }),
  translate: z.object({
    city: z.string().nonempty(),
    company_name: z.array(z.string().nonempty()).nonempty(),
    date: z.string().nullable().optional().refine(v => v === null || isoDateRegex.test(v), { message: 'date must be YYYY-MM-DD or null' }),
    title: z.string().nonempty()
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
