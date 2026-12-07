import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const websiteRoot = fileURLToPath(new URL('../', import.meta.url));
const pyodideEntry = fileURLToPath(import.meta.resolve('pyodide'));
const sourceDir = dirname(pyodideEntry);
const outputDir = join(websiteRoot, 'public', 'pyodide');
const assetPattern = /\.(?:wasm|data|mjs|js|json|zip)$/;

await mkdir(outputDir, { recursive: true });

let copied = 0;
for (const entry of await readdir(sourceDir, { withFileTypes: true })) {
  if (!entry.isFile() || !assetPattern.test(entry.name)) continue;
  await copyFile(join(sourceDir, entry.name), join(outputDir, entry.name));
  copied += 1;
}

if (!copied) {
  throw new Error(`No Pyodide runtime assets found in ${sourceDir}`);
}

console.log(`Copied ${copied} Pyodide runtime assets to ${outputDir}`);
