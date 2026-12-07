import { describe, expect, it } from 'vitest';
import { getCatalog, renderMarkdown, validateReferences } from './content';

describe('repository content', () => {
  it('keeps unfinished owner documents out of the public catalog', () => {
    const catalog = getCatalog(false);
    expect(catalog.errors).toEqual([]);
    expect(catalog.published).toEqual([]);
    expect(catalog.drafts.map((draft) => draft.sourceName)).toContain('conceptbase/01_objectModel.md');
  });

  it('keeps a challenge and experiment in the same source document without exposing them in concept prose', () => {
    const catalog = getCatalog(true);
    expect(catalog.errors).toEqual([]);
    const concept = catalog.published.find((item) => item.id === 'reference-object-model');
    expect(concept).toBeDefined();
    expect(concept?.body).toContain('Variables are names');
    expect(concept?.body).not.toContain('## Problem');
    expect(concept?.challenge).toContain('## Problem');
    expect(concept?.experiment).toContain('print(a is b)');
  });

  it('renders math, tables and SVG while stripping script tags', async () => {
    const catalog = getCatalog(true);
    const concept = catalog.published[0];
    const html = await renderMarkdown('A $x^2$ value.\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="3" /></svg><script>alert(1)</script>', concept, catalog.published);
    expect(html).toContain('class="katex"');
    expect(html).toContain('<table>');
    expect(html).toContain('<svg');
    expect(html).not.toContain('<script');
  });

  it('keeps authored anchors and image paths usable after rendering', async () => {
    const catalog = getCatalog(true);
    const concept = catalog.published[0];
    const markdown = '## Details\n\n[Jump](#details)\n\n![Diagram](./test-diagram.svg)\n\n> [!NOTE]\n> Check this.';
    const errors: string[] = [];
    validateReferences({ ...concept, body: markdown, challenge: '' }, catalog.published, errors);
    expect(errors).toEqual([]);
    const html = await renderMarkdown(markdown, concept, catalog.published);
    expect(html).toContain('id="details"');
    expect(html).toContain('href="#details"');
    expect(html).toContain('content-assets/fixtures/test-diagram.svg');
    expect(html).toContain('data-callout="note"');
    expect(html).not.toContain('[!NOTE]');
  });

  it('rejects a missing local lesson asset and accepts a safe interactive stepper', async () => {
    const catalog = getCatalog(true);
    const concept = catalog.published[0];
    const errors: string[] = [];
    validateReferences({ ...concept, body: '![Broken](./missing.svg)', challenge: '' }, catalog.published, errors);
    expect(errors.some((error) => error.includes('missing.svg'))).toBe(true);
    const markdown = '```visualization\n{"title":"Trace","steps":[{"label":"Start","description":"First"},{"label":"Finish","description":"Second","state":"2"}]}\n```';
    const html = await renderMarkdown(markdown, concept, catalog.published);
    expect(html).toContain('data-viz=');
    expect(html).not.toContain('<script');
  });
});
