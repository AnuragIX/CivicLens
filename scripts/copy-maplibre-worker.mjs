import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const sourceDir = resolve(rootDir, 'node_modules', 'maplibre-gl', 'dist');
const targetDir = resolve(rootDir, 'public', 'maplibre');

const FILES = ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs'];

if (!existsSync(sourceDir)) {
  console.warn(
    `[copy-maplibre-worker] Skipping: ${sourceDir} not found yet.`
  );
  process.exit(0);
}

mkdirSync(targetDir, { recursive: true });

for (const fileName of FILES) {
  const src = resolve(sourceDir, fileName);
  const dest = resolve(targetDir, fileName);
  if (!existsSync(src)) {
    throw new Error(`[copy-maplibre-worker] Missing required file: ${src}`);
  }
  copyFileSync(src, dest);
}

console.log(
  `[copy-maplibre-worker] Copied ${FILES.join(', ')} to public/maplibre/`
);
