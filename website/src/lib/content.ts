import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { z } from 'zod';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeKatex from 'rehype-katex';
import rehypeShiki from '@shikijs/rehype';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import { codeToHtml } from 'shiki';
import type { Root, Element } from 'hast';

export const CATEGORIES = [
  'Foundations',
  'Advanced Python',
  'Language Internals',
  'Software Engineering',
  'Algorithms and Computational Mathematics',
  'Systems Engineering',
  'AI and Scientific Computing',
  'Language Engineering',
] as const;

function findRoot(): string {
  const candidate = [process.cwd(), resolve(process.cwd(), '..'), fileURLToPath(new URL('../../../', import.meta.url))]
    .find((path) => existsSync(join(path, 'conceptbase')) && existsSync(join(path, 'codebase')));
  if (!candidate) throw new Error('Could not locate repository content directories.');
  return candidate;
}
const root = findRoot();
const conceptDir = join(root, 'conceptbase');
const fixtureDir = join(root, 'website', 'fixtures');
const imageExtensions = new Set(['.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif']);
const visualizationSchema = z.object({
  title: z.string().min(1).max(120),
  steps: z.array(z.object({
    label: z.string().min(1).max(120),
    description: z.string().min(1).max(500),
    state: z.string().max(2000).optional(),
  })).min(2).max(30),
});

const metadataSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1),
  category: z.enum(CATEGORIES),
  description: z.string().min(1),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  status: z.enum(['draft', 'published']),
  implementation: z.string().endsWith('.py'),
  prerequisites: z.array(z.string()).optional(),
});

export type Metadata = z.infer<typeof metadataSchema>;
export type Concept = Metadata & {
  sourcePath: string;
  sourceName: string;
  body: string;
  challenge: string;
  experiment: string;
  implementationCode: string;
  number: string;
  fixture?: boolean;
};
export type Draft = { title: string; sourceName: string; category?: string };
export type Catalog = { published: Concept[]; drafts: Draft[]; errors: string[] };

function markdownFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? markdownFiles(path) : extname(path).toLowerCase() === '.md' ? [path] : [];
  }).sort(compareAscii);
}

function compareAscii(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }

function slugify(value: string): string {
  return value.toLowerCase().trim().normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-');
}

function headingIds(markdown: string): Set<string> {
  const ids = new Set<string>();
  const counts = new Map<string, number>();
  for (const match of markdown.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const slug = slugify(match[1].replace(/[`*_]/g, ''));
    const count = counts.get(slug) ?? 0;
    counts.set(slug, count + 1);
    ids.add(count ? `${slug}-${count}` : slug);
  }
  return ids;
}

function visualizationBlocks(markdown: string): string[] {
  return [...markdown.matchAll(/^```visualization\s*\n([\s\S]*?)\n```\s*$/gm)].map((match) => match[1]);
}

function validateVisualizations(markdown: string, sourceName: string, errors: string[]): void {
  for (const block of visualizationBlocks(markdown)) {
    try { visualizationSchema.parse(JSON.parse(block)); }
    catch (error) { errors.push(`${sourceName}: invalid visualization JSON: ${String(error)}`); }
  }
}

function localReferences(markdown: string): { target: string; image: boolean }[] {
  const references = [...markdown.matchAll(/(!?)\[[^\]]*\]\(\s*<?([^\s)>]+)>?/g)]
    .map((match) => ({ target: match[2], image: match[1] === '!' }));
  for (const match of markdown.matchAll(/<(a|img)\b[^>]*?\b(?:href|src)=["']([^"']+)["'][^>]*>/gi)) {
    references.push({ target: match[2], image: match[1].toLowerCase() === 'img' });
  }
  return references;
}

function isInside(path: string, directory: string): boolean {
  return path.startsWith(`${directory}${sep}`);
}

function basePath(): string {
  const base = import.meta.env?.BASE_URL || process.env.PUBLIC_BASE_PATH || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

function resolveReference(raw: string, concept: Concept, all: Concept[]): { kind: string; url: string; path?: string; fragment?: string } {
  if (/^[a-z][a-z\d+.-]*:/i.test(raw) || raw.startsWith('//')) return { kind: 'external', url: raw };
  const [pathname, fragment] = raw.split('#', 2);
  if (!pathname) return { kind: 'anchor', url: raw, fragment };
  if (pathname.startsWith('/')) {
    const route = pathname.replace(/^\/+/, '');
    const known = ['sign-in/', 'sign-up/', 'forgot-password/', 'reset-password/', 'profile/', ''];
    const conceptRoute = route.match(/^concepts\/([a-z0-9-]+)\/?$/);
    if (known.includes(route) || (conceptRoute && all.some((item) => item.id === conceptRoute[1]))) {
      return { kind: 'route', url: `${basePath()}${route}${fragment ? `#${fragment}` : ''}` };
    }
    return { kind: 'invalid', url: raw };
  }
  let target: string;
  try { target = resolve(dirname(concept.sourcePath), decodeURIComponent(pathname)); }
  catch { return { kind: 'invalid', url: raw }; }
  if (!isInside(target, root)) return { kind: 'invalid', url: raw };
  const other = all.find((item) => item.sourcePath === target);
  if (other) return { kind: 'concept', url: `${basePath()}concepts/${other.id}/${fragment ? `#${fragment}` : ''}`, path: target, fragment };
  if (!existsSync(target)) return { kind: 'missing', url: raw, path: target };
  const extension = extname(target).toLowerCase();
  if (imageExtensions.has(extension) && (isInside(target, conceptDir) || isInside(target, fixtureDir))) {
    const fromFixture = isInside(target, fixtureDir);
    const directory = fromFixture ? fixtureDir : conceptDir;
    const prefix = fromFixture ? 'fixtures' : 'conceptbase';
    return { kind: 'asset', url: `${basePath()}content-assets/${prefix}/${relative(directory, target).split(sep).map(encodeURIComponent).join('/')}`, path: target };
  }
  if (extension === '.md') return { kind: 'unpublished', url: raw, path: target };
  return { kind: 'source', url: `https://github.com/VMV09/project-python/blob/main/${relative(root, target).split(sep).map(encodeURIComponent).join('/')}`, path: target };
}

export function validateReferences(concept: Concept, all: Concept[], errors: string[]): void {
  for (const markdown of [concept.body, concept.challenge]) {
    const anchors = headingIds(markdown);
    validateVisualizations(markdown, concept.sourceName, errors);
    for (const { target, image } of localReferences(markdown)) {
      const reference = resolveReference(target, concept, all);
      if (reference.kind === 'anchor' && reference.fragment && !anchors.has(reference.fragment)) {
        errors.push(`${concept.sourceName}: missing heading #${reference.fragment}`);
      } else if (['invalid', 'missing', 'unpublished'].includes(reference.kind)) {
        errors.push(`${concept.sourceName}: unresolved ${image ? 'image' : 'link'} ${target}`);
      } else if (image && reference.kind !== 'asset' && reference.kind !== 'external') {
        errors.push(`${concept.sourceName}: image must refer to an image asset: ${target}`);
      }
    }
  }
}

function titleFromFilename(name: string): string {
  return basename(name, '.md').replace(/^\d+[_-]?/, '').replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
}

function splitSection(markdown: string, name: string): { body: string; section: string } {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const first = markdown.indexOf(start);
  if (first < 0) return { body: markdown, section: '' };
  const last = markdown.indexOf(end, first + start.length);
  if (last < 0) throw new Error(`Missing ${end}`);
  return {
    body: `${markdown.slice(0, first)}${markdown.slice(last + end.length)}`.trim(),
    section: markdown.slice(first + start.length, last).trim(),
  };
}

function extractExperiment(markdown: string): string {
  const match = markdown.match(/^```(?:python|py)\s*\n([\s\S]*?)\n```\s*$/m);
  return match?.[1] ?? '';
}

export function getCatalog(includeFixtures = false): Catalog {
  const published: Concept[] = [];
  const drafts: Draft[] = [];
  const errors: string[] = [];
  const files = [
    ...markdownFiles(conceptDir).map((path) => ({ path, fixture: false })),
    ...(includeFixtures ? markdownFiles(fixtureDir).map((path) => ({ path, fixture: true })) : []),
  ];
  for (const { path, fixture } of files) {
    const sourceName = relative(root, path).replaceAll('\\', '/');
    let parsed: matter.GrayMatterFile<string>;
    try {
      parsed = matter(readFileSync(path, 'utf8'));
    } catch (error) {
      errors.push(`${sourceName}: ${String(error)}`);
      continue;
    }
    if (parsed.data.status && parsed.data.status !== 'published' && parsed.data.status !== 'draft') {
      errors.push(`${sourceName}: status must be draft or published`);
      continue;
    }
    if (parsed.data.status !== 'published') {
      drafts.push({
        title: String(parsed.data.title || titleFromFilename(path)),
        sourceName,
        category: typeof parsed.data.category === 'string' ? parsed.data.category : undefined,
      });
      continue;
    }
    const result = metadataSchema.safeParse(parsed.data);
    if (!result.success) {
      errors.push(`${sourceName}: ${z.prettifyError(result.error)}`);
      continue;
    }
    const metadata = result.data;
    const implementationPath = resolve(root, metadata.implementation);
    if (!implementationPath.startsWith(`${join(root, 'codebase')}/`) || !existsSync(implementationPath)) {
      errors.push(`${sourceName}: implementation must point to an existing file in codebase/`);
      continue;
    }
    try {
      const challenge = splitSection(parsed.content, 'challenge');
      const experiment = splitSection(challenge.body, 'experiment');
      if (!challenge.section) {
        errors.push(`${sourceName}: published concepts need a challenge section`);
        continue;
      }
      published.push({
        ...metadata,
        sourcePath: path,
        sourceName,
        body: experiment.body,
        challenge: challenge.section,
        experiment: extractExperiment(experiment.section),
        implementationCode: readFileSync(implementationPath, 'utf8'),
        number: '',
        fixture,
      });
    } catch (error) {
      errors.push(`${sourceName}: ${String(error)}`);
    }
  }
  const ids = new Set<string>();
  for (const concept of published) {
    if (ids.has(concept.id)) errors.push(`Duplicate concept id: ${concept.id}`);
    ids.add(concept.id);
  }
  for (const concept of published) {
    for (const prerequisite of concept.prerequisites ?? []) {
      if (!ids.has(prerequisite)) errors.push(`${concept.id}: unknown prerequisite ${prerequisite}`);
    }
    validateReferences(concept, published, errors);
  }
  published.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || compareAscii(a.id, b.id));
  drafts.sort((a, b) => compareAscii(a.sourceName, b.sourceName));
  const counts = new Map<string, number>();
  for (const concept of published) {
    const number = (counts.get(concept.category) ?? 0) + 1;
    counts.set(concept.category, number);
    concept.number = String(number).padStart(3, '0');
  }
  return { published, drafts, errors };
}

const schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'svg', 'g', 'path', 'rect', 'circle', 'line', 'polyline', 'polygon', 'text', 'defs', 'marker'],
  attributes: {
    ...defaultSchema.attributes,
    svg: ['viewBox', 'width', 'height', 'role', 'aria-label', 'className'],
    g: ['fill', 'stroke', 'strokeWidth', 'transform', 'className'],
    path: ['d', 'fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin'],
    rect: ['x', 'y', 'width', 'height', 'rx', 'fill', 'stroke', 'strokeWidth'],
    circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'strokeWidth'],
    line: ['x1', 'y1', 'x2', 'y2', 'stroke', 'strokeWidth'],
    polyline: ['points', 'fill', 'stroke', 'strokeWidth'],
    polygon: ['points', 'fill', 'stroke', 'strokeWidth'],
    text: ['x', 'y', 'fill', 'fontSize', 'textAnchor'],
    code: [...(defaultSchema.attributes?.code ?? []), ['className', /^language-/]],
    div: [...(defaultSchema.attributes?.div ?? []), 'className', 'dataViz', 'data-viz'],
  },
} as unknown as typeof defaultSchema;

function nodeText(node: { type: string; value?: unknown; children?: unknown }): string {
  if (node.type === 'text') return String(node.value ?? '');
  if (!Array.isArray(node.children)) return '';
  return node.children.map((child) => nodeText(child)).join('');
}

function withVisualizations(markdown: string): string {
  return markdown.replace(/^```visualization\s*\n([\s\S]*?)\n```\s*$/gm, (_whole, source: string) => {
    const data = visualizationSchema.parse(JSON.parse(source));
    const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64');
    return `<div class="step-visualization" data-viz="${encoded}"><p>Interactive visualization loading…</p></div>`;
  });
}

export async function renderMarkdown(markdown: string, concept: Concept, all: Concept[]): Promise<string> {
  const counts = new Map<string, number>();
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize, schema)
    .use(rehypeKatex)
    .use(rehypeShiki, { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false })
    .use(() => (tree) => {
      visit(tree as Root, 'element', (node: Element) => {
        if (/^h[1-6]$/.test(node.tagName)) {
          const slug = slugify(nodeText(node));
          const count = counts.get(slug) ?? 0;
          counts.set(slug, count + 1);
          node.properties.id = count ? `${slug}-${count}` : slug;
        }
        if (node.tagName === 'blockquote') {
          const paragraph = node.children.find((child) => child.type === 'element' && child.tagName === 'p');
          if (paragraph?.type === 'element' && paragraph.tagName === 'p') {
            const first = paragraph.children.find((child) => child.type === 'text' && child.value.trim());
            if (first?.type === 'text') {
              const match = first.value.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
              if (match) {
                const label = match[1].toLowerCase();
                first.value = first.value.slice(match[0].length);
                node.properties.dataCallout = label;
                node.children.unshift({ type: 'element', tagName: 'strong', properties: { className: ['callout-title'] }, children: [{ type: 'text', value: label[0].toUpperCase() + label.slice(1) }] });
              }
            }
          }
        }
        if (node.tagName === 'a' || node.tagName === 'img') {
          const key = node.tagName === 'a' ? 'href' : 'src';
          const raw = node.properties[key];
          if (typeof raw === 'string') {
            const reference = resolveReference(raw, concept, all);
            if (!['invalid', 'missing', 'unpublished'].includes(reference.kind)) node.properties[key] = reference.url;
          }
        }
      });
    })
    .use(rehypeStringify);
  return String(await processor.process(withVisualizations(markdown)));
}

export async function renderPython(code: string): Promise<string> {
  return codeToHtml(code, { lang: 'python', themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false });
}

export function searchText(concept: Concept): string {
  return [concept.title, concept.category, concept.description, concept.body, concept.challenge]
    .join(' ')
    .replace(/<[^>]+>|[`*_#>(){}!|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
