#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { readConfig, collectPaths } from './config.js';
import { convertAll } from './convert.js';
import { buildSearchIndex } from './search.js';

// Parse CLI arguments
const args = parseArgs(process.argv.slice(2));

const docsDir = path.resolve(args['docs-dir'] || './docs');
const configDir = path.resolve(args['config-dir'] || './config');
const outDir = path.resolve(args['out-dir'] || './json');

console.log('labdocs-json-builder');
console.log(`  docs-dir:   ${docsDir}`);
console.log(`  config-dir: ${configDir}`);
console.log(`  out-dir:    ${outDir}`);
console.log('');

// Validate inputs
if (!fs.existsSync(docsDir)) {
  console.error(`Error: docs directory not found: ${docsDir}`);
  process.exit(1);
}
if (!fs.existsSync(configDir)) {
  console.error(`Error: config directory not found: ${configDir}`);
  process.exit(1);
}

// Clean and create output directory
fs.mkdirSync(outDir, { recursive: true });

// Step 1: Read config
console.log('Reading config...');
const config = readConfig(configDir);
console.log(`  Site name: ${config.name}`);
console.log(`  Nav items: ${config.nav.length}`);
console.log('');

// Step 2: Convert markdown files to AST JSON
console.log('Converting markdown to AST JSON...');
const pages = collectPaths(config.nav);
const results = convertAll(pages, docsDir, outDir);
console.log(`  ${results.length} pages converted`);
console.log('');

// Step 3: Write navigation manifest
console.log('Writing manifest.json...');
const manifest = {
  name: config.name,
  nav: config.nav,
};
const manifestPath = path.join(outDir, 'manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log('  ✓ manifest.json');
console.log('');

// Step 4: Copy images
const imagesDir = path.join(docsDir, 'images');
if (fs.existsSync(imagesDir)) {
  console.log('Copying images...');
  const imagesOutDir = path.join(outDir, 'images');
  copyDirRecursive(imagesDir, imagesOutDir);
  console.log(`  ✓ images/ copied`);
  console.log('');
}

// Step 5: Build search index
console.log('Building search index...');
buildSearchIndex(results, outDir);
console.log('');

console.log('Done.');

/**
 * Recursively copy a directory and its contents.
 */
function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Simple CLI argument parser.
 * Supports: --key value and --key=value
 */
function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const eqIndex = arg.indexOf('=');
      if (eqIndex !== -1) {
        result[arg.slice(2, eqIndex)] = arg.slice(eqIndex + 1);
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        result[arg.slice(2)] = argv[i + 1];
        i++;
      } else {
        result[arg.slice(2)] = true;
      }
    }
  }
  return result;
}
