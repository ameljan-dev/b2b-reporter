import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

export default function exportJson(payload, filename) {
  const outputDir = path.resolve(dirname(fileURLToPath(import.meta.url)), '../../output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const filePath = path.join(outputDir, filename);
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');

  return filePath;
}
