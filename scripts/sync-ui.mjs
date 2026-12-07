import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const out = `// Auto-generated from public/index.html — run "node scripts/sync-ui.mjs" after editing public/index.html\nexport const DASHBOARD_HTML = ${JSON.stringify(html)};\n`;
fs.writeFileSync(path.join(root, 'src', 'ui.js'), out, 'utf8');
console.log(`Synced src/ui.js (${html.length} bytes)`);
