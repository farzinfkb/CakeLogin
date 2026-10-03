// Cross-platform packaging: zips a build dir into a versioned .zip using
// archiver (pure JS), so it works on Windows/macOS/Linux alike.
//
//   node scripts/zip.mjs [srcDir] [label]
//   node scripts/zip.mjs                 -> dist/         -> session-login-<v>.zip
//   node scripts/zip.mjs dist-firefox firefox -> session-login-firefox-<v>.zip
import { createWriteStream, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import archiver from 'archiver';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const srcDir = join(root, process.argv[2] || 'dist');
const label = process.argv[3] ? `-${process.argv[3]}` : '';

if (!existsSync(srcDir)) {
  console.error(`${srcDir} not found. Run the build first.`);
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const outName = `session-login${label}-${pkg.version}.zip`;
const outPath = join(root, outName);

const output = createWriteStream(outPath);
const archive = archiver('zip', { zlib: { level: 9 } });

output.on('close', () => console.log(`Created ${outName} (${archive.pointer()} bytes)`));
archive.on('warning', (err) => {
  if (err.code === 'ENOENT') console.warn(err.message);
  else throw err;
});
archive.on('error', (err) => {
  throw err;
});

archive.pipe(output);
archive.directory(srcDir, false);
await archive.finalize();
