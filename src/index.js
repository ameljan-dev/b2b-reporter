import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import _ from 'lodash';
import generateReport from './services/reportService.js';
import checkConfiguration from './utils/validateConfig.js';
import config from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * config.js is tracked by git, so secrets do not belong in it. Two ways out,
 * both optional and both winning over config.js:
 *  - config.local.js (git-ignored), deep-merged on top of config.js
 *  - GITHUB_TOKEN environment variable
 */
async function loadConfig() {
  let cfg = config;

  const localPath = path.resolve(__dirname, '../config.local.js');
  if (fs.existsSync(localPath)) {
    const local = (await import(pathToFileURL(localPath).href)).default;
    // arrays are replaced rather than merged item by item
    cfg = _.mergeWith({}, cfg, local, (objValue, srcValue) =>
      Array.isArray(srcValue) ? srcValue : undefined
    );
    console.log('Using overrides from config.local.js');
  }

  if (process.env.GITHUB_TOKEN) {
    cfg = { ...cfg, general: { ...cfg.general, token: process.env.GITHUB_TOKEN } };
    console.log('Using token from GITHUB_TOKEN environment variable');
  }

  return cfg;
}

async function main() {
  try {
    const cfg = await loadConfig();
    await checkConfiguration(cfg);
    await generateReport(cfg);
  } catch (error) {
    console.error('Error generating report:', error);
  }
}

main();
