import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import _ from 'lodash';
import fetchData from '../utils/fetchData.js';
import generateFileFromHtml from '../utils/generateFile.js';
import formatDate from '../utils/formatDate.js';
import {
  replacePlaceholders,
  getDateRangeReplacements,
  buildCompanyInfoHtml,
  buildCommitsListHtml,
  getOutputName
} from '../utils/templateHelpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function renderReportHtml(template, data, config) {
  const reportDate = formatDate(config.translate.date || new Date().toISOString().slice(0, 10));
  const title = replacePlaceholders(config.translate.title, getDateRangeReplacements(config));

  return template
    .replace('{{file_name}}', getOutputName(config))
    .replace('{{city}}', config.translate.city)
    .replace('{{reportDate}}', reportDate)
    .replace('{{companyInfo}}', buildCompanyInfoHtml(config.translate.company_name))
    .replace('{{title}}', title)
    .replace('{{commitsList}}', buildCommitsListHtml(data))
}

export default async function generateReport(config) {
  const data = await fetchData(config);
  // Log per-repository commit counts to console (do not include in PDF)
  try {
    console.log('Commit counts by repository:');
    _.forEach(data, (groups, repo) => {
      const total = _.sumBy(groups || [], group => (group.commits && group.commits.length) || 0);
      console.log(`- ${repo}: ${total}`);
    });
  } catch (e) {
    // ignore logging errors
  }
  const templatePath = path.resolve(__dirname, '../templates/basic.html');
  const template = fs.readFileSync(templatePath, 'utf8');
  const html = renderReportHtml(template, data, config);
  const outputName = getOutputName(config);

  await generateFileFromHtml(html, `${outputName}.pdf`);
}
