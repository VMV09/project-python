import { getCatalog } from '../src/lib/content';

const catalog = getCatalog(false);
for (const draft of catalog.drafts) {
  console.log(`Draft (excluded from production): ${draft.sourceName}`);
}
if (catalog.errors.length) {
  for (const error of catalog.errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(`Validated ${catalog.published.length} published concepts.`);
}
