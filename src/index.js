import generateReport from './services/reportService.js';
import checkConfiguration from './utils/validateConfig.js';
import config from '../config.js';

async function main() {
  try {
    await checkConfiguration(config);
    await generateReport(config);
  } catch (error) {
    console.error('Error generating report:', error);
  }
}

main();