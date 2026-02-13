import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import puppeteer from 'puppeteer';

export default async function generateFileFromHtml(html, filename) {
  const outputDir = path.resolve(dirname(fileURLToPath(import.meta.url)), '../../output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const filePath = path.join(outputDir, filename);

  let browser;
  try {
    browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    await page.pdf({
      path: filePath,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate:
        '<div style="width:100%; font-size:10px; color:black; text-align:right; padding:0 10mm;"><span class="pageNumber"></span>/<span class="totalPages"></span></div>',
      margin: {
        top: '10mm',
        right: '10mm',
        bottom: '12mm',
        left: '10mm'
      }
    });

    console.log('\n✔ Report generated successfully!');
    console.log('- File at:', filePath + '\n');
    console.log('If you liked the project, please STAR it on GitHub: https://github.com/ameljan-dev/b2b-reporter\n');
  } catch (err) {
    console.error('PDF generation error:', err);
    throw err;
  } finally {
    if (browser) await browser.close();
  }
}
