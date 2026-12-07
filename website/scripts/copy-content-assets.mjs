import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../../', import.meta.url);
const output = new URL('../public/content-assets/', import.meta.url);
const imageExtensions = new Set(['.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif']);

async function copyImages(source, destination) {
  let copied = 0;
  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const from = join(source, entry.name);
    const to = join(destination, entry.name);
    if (entry.isDirectory()) {
      copied += await copyImages(from, to);
    } else if (entry.isFile() && imageExtensions.has(entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase())) {
      await cp(from, to);
      copied += 1;
    }
  }
  return copied;
}

await rm(output, { recursive: true, force: true });
const conceptbase = new URL('conceptbase/', root);
let copied = await copyImages(conceptbase.pathname, new URL('conceptbase/', output).pathname);
if (process.env.BUILD_WITH_FIXTURES === '1' || process.env.PUBLIC_SHOW_DEV_FIXTURES === '1') {
  copied += await copyImages(new URL('website/fixtures/', root).pathname, new URL('fixtures/', output).pathname);
}
console.log(`Copied ${copied} content images.`);
