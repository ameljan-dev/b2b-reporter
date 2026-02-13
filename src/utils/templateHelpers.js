import formatDate from './formatDate.js';
import _ from 'lodash';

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
            return `<li><a href="${url}">${message}</a></li>`;
          })
          .join('');
        return `<section class="date-group"><h4>${dateLabel}</h4><ul>${commitsHtml}</ul></section>`;
      }).join('');
      return `<section class="repo-block">${repoHeader}${groupsHtml}</section>`;
    })
    .join('');
}

export function getOutputName(config) {
  return replacePlaceholders(
    config.general.report.output_name,
    getDateRangeReplacements(config)
  );
}
