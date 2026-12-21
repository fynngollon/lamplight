// Builds dist/preview.html: one self-contained file (CSS and JS inlined) for a quick preview
// where the multi-file PWA can't be served. The PWA itself needs no build step.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const stripModule = (src) =>
  src
    .replace(/^import[\s\S]*?from\s+'[^']+';\s*$/gm, '')
    .replace(/^export\s+(?=(const|function|let)\b)/gm, '');

const js = [read('src/logic.js'), read('src/store.js'), read('src/lumi.js').replace(/\bMOODS\b/g, 'LUMI_MOODS'), read('src/app.js')].map(stripModule).join('\n');
const svg = read('icon.svg').trim();

let html = read('index.html')
  .replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\n/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(svg)}">`)
  .replace('<link rel="stylesheet" href="src/styles.css">', `<style>\n${read('src/styles.css')}</style>`)
  .replace('<script type="module" src="src/app.js"></script>', `<script type="module">\n${js}\n</script>`);

const extra = process.argv[2] ? readFileSync(process.argv[2], 'utf8') : '';
html = html.replace('</body>', `${extra}</body>`);

mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/preview.html', import.meta.url), html);
console.log('wrote dist/preview.html', html.length, 'bytes');
