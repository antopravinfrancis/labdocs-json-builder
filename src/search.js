import fs from 'node:fs';
import path from 'node:path';
import lunr from 'lunr';
import { extractText } from './convert.js';

/**
 * Build a Lunr.js search index from converted page results.
 *
 * @param {Array} pages - Array of { title, path, ast } from convertAll()
 * @param {string} outDir - Output directory to write search-index.json
 */
export function buildSearchIndex(pages, outDir) {
  const documents = pages.map(page => ({
    title: page.title || '',
    body: extractBodyText(page.ast),
    path: page.path,
  }));

  const idx = lunr(function () {
    this.ref('path');
    this.field('title', { boost: 10 });
    this.field('body');

    for (const doc of documents) {
      this.add(doc);
    }
  });

  const searchData = {
    index: idx,
    documents: documents.map(d => ({ title: d.title, path: d.path })),
  };

  const outputFile = path.join(outDir, 'search-index.json');
  fs.writeFileSync(outputFile, JSON.stringify(searchData, null, 2));
  console.log(`  ✓ search-index.json (${pages.length} pages indexed)`);
}

/**
 * Recursively extract all text content from an AST tree for indexing.
 */
function extractBodyText(ast) {
  if (!ast || !ast.children) return '';

  return ast.children
    .map(node => {
      if (node.type === 'heading') return extractText(node);
      if (node.type === 'paragraph') return extractText(node);
      if (node.type === 'listItem') return extractText(node);
      if (node.type === 'code') return node.value || '';
      if (node.type === 'image') return node.alt || '';
      if (node.type === 'table') return extractTableText(node);
      if (node.type === 'blockquote') return extractBodyText(node);
      if (node.type === 'list') return extractBodyText(node);
      if (node.children) return extractBodyText(node);
      return '';
    })
    .filter(Boolean)
    .join(' ');
}

function extractTableText(table) {
  if (!table.children) return '';
  return table.children
    .map(row =>
      row.children ? row.children.map(cell => extractText(cell)).join(' ') : ''
    )
    .join(' ');
}
