import fs from 'node:fs';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';

const processor = unified().use(remarkParse).use(remarkGfm);

/**
 * Convert a single markdown file to an AST JSON object.
 *
 * @param {string} mdFilePath - Absolute path to the .md file
 * @returns {{ title: string, ast: object }} - Parsed AST and extracted title
 */
export function convertFile(mdFilePath) {
  const markdown = fs.readFileSync(mdFilePath, 'utf8');
  const tree = processor.parse(markdown);

  // Extract the title from the first heading (h1) if present
  const title = extractTitle(tree);

  return { title, ast: tree };
}

/**
 * Convert all pages from nav and write index.json files to outDir.
 *
 * @param {Array} pages - Array of { title, path } from collectPaths()
 * @param {string} docsDir - Path to the docs/ directory
 * @param {string} outDir - Path to the output directory
 * @returns {Array} - Array of { title, path, ast } for search indexing
 */
export function convertAll(pages, docsDir, outDir) {
  const results = [];

  for (const page of pages) {
    const mdPath = path.join(docsDir, page.path);

    if (!fs.existsSync(mdPath)) {
      console.warn(`Warning: ${page.path} not found at ${mdPath}, skipping`);
      continue;
    }

    const { title, ast } = convertFile(mdPath);
    rewriteImageUrls(ast, page.path);
    const pageTitle = title || page.title;

    // Determine output path: docs/getting-started/step-1.md → json/getting-started/step-1/index.json
    const relativePath = page.path.replace(/\.md$/, '');
    const outputDir = relativePath === 'index'
      ? outDir
      : path.join(outDir, relativePath);
    const outputFile = path.join(outputDir, 'index.json');

    fs.mkdirSync(outputDir, { recursive: true });

    const output = {
      title: pageTitle,
      ast,
      path: relativePath,
    };

    fs.writeFileSync(outputFile, JSON.stringify(output, null, 2));
    console.log(`  ✓ ${page.path} → ${path.relative(outDir, outputFile)}`);

    results.push(output);
  }

  return results;
}

/**
 * Extract the title from the first h1 heading in the AST.
 */
function extractTitle(tree) {
  for (const node of tree.children) {
    if (node.type === 'heading' && node.depth === 1) {
      return extractText(node);
    }
  }
  return null;
}

/**
 * Rewrite image URLs in the AST to be root-relative.
 *
 * Resolves relative paths like "../images/topology.png" from a page at
 * "getting-started/overview.md" into "images/topology.png", so the
 * frontend can resolve all images from the output root.
 */
export function rewriteImageUrls(node, pagePath) {
  if (node.type === 'image' && node.url && !isAbsoluteUrl(node.url)) {
    const pageDir = path.dirname(pagePath);
    const resolved = path.normalize(path.join(pageDir, node.url));
    node.url = resolved.split(path.sep).join('/');
  }
  if (node.children) {
    for (const child of node.children) {
      rewriteImageUrls(child, pagePath);
    }
  }
}

function isAbsoluteUrl(url) {
  return /^https?:\/\//.test(url) || url.startsWith('/');
}

/**
 * Recursively extract plain text from an AST node.
 */
export function extractText(node) {
  if (node.type === 'text') return node.value;
  if (node.type === 'inlineCode') return node.value;
  if (node.type === 'image') return node.alt || '';
  if (node.children) return node.children.map(extractText).join('');
  return '';
}
