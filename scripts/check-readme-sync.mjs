// CI guard: keep README.md and README.fa.md in sync.
//  - same number of ## and ### section headings (so a section added to one
//    language but not the other fails the build)
//  - every platform label from the registry appears in both READMEs
//    (catches the "docs mention fewer services than we support" drift)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (f) => readFileSync(join(root, f), 'utf8');

const en = read('README.md');
const fa = read('README.fa.md');

const errors = [];

const count = (text, re) => (text.match(re) ?? []).length;
const h2 = [count(en, /^## /gm), count(fa, /^## /gm)];
const h3 = [count(en, /^### /gm), count(fa, /^### /gm)];
if (h2[0] !== h2[1]) errors.push(`## heading count differs: en=${h2[0]} fa=${h2[1]}`);
if (h3[0] !== h3[1]) errors.push(`### heading count differs: en=${h3[0]} fa=${h3[1]}`);

// Platform labels are the single source of truth in src/lib/platforms.ts.
const platforms = read('src/lib/platforms.ts');
const labels = [...platforms.matchAll(/label:\s*'([^']+)'/g)].map((m) => m[1]);
for (const label of labels) {
  if (!en.includes(label)) errors.push(`README.md is missing service label: ${label}`);
  if (!fa.includes(label)) errors.push(`README.fa.md is missing service label: ${label}`);
}

if (errors.length) {
  console.error('README sync check failed:\n - ' + errors.join('\n - '));
  process.exit(1);
}
console.log(`README sync OK (${labels.length} services, ${h2[0]} sections).`);
