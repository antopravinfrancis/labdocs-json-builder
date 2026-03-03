import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { convertFile, convertAll, extractText, rewriteImageUrls } from '../src/convert.js';

const fixturesDocs = path.resolve('test/fixtures/simple-test-lab/labdocs/docs');
const tmpOut = path.resolve('test/tmp-convert-output');

describe('extractText', () => {
  it('returns value for text nodes', () => {
    assert.equal(extractText({ type: 'text', value: 'hello' }), 'hello');
  });

  it('returns value for inlineCode nodes', () => {
    assert.equal(extractText({ type: 'inlineCode', value: 'code' }), 'code');
  });

  it('recursively extracts text from children', () => {
    const node = {
      type: 'paragraph',
      children: [
        { type: 'text', value: 'Connect to ' },
        { type: 'inlineCode', value: '10.0.0.1' },
      ],
    };
    assert.equal(extractText(node), 'Connect to 10.0.0.1');
  });

  it('returns empty string for nodes without text or children', () => {
    assert.equal(extractText({ type: 'thematicBreak' }), '');
  });

  it('returns alt text for image nodes', () => {
    assert.equal(extractText({ type: 'image', alt: 'Network Diagram', url: 'img.png' }), 'Network Diagram');
  });

  it('returns empty string for image nodes without alt', () => {
    assert.equal(extractText({ type: 'image', url: 'img.png' }), '');
  });

  it('handles deeply nested children', () => {
    const node = {
      type: 'strong',
      children: [
        { type: 'emphasis', children: [
          { type: 'text', value: 'deep' }
        ]}
      ],
    };
    assert.equal(extractText(node), 'deep');
  });
});

describe('convertFile', () => {
  it('converts a markdown file to AST', () => {
    const mdPath = path.join(fixturesDocs, 'index.md');
    const result = convertFile(mdPath);

    assert.ok(result.ast);
    assert.equal(result.ast.type, 'root');
    assert.ok(Array.isArray(result.ast.children));
  });

  it('extracts the h1 title', () => {
    const mdPath = path.join(fixturesDocs, 'index.md');
    const result = convertFile(mdPath);

    assert.equal(result.title, 'Sample Lab Documentation');
  });

  it('extracts title from step-1.md', () => {
    const mdPath = path.join(fixturesDocs, 'getting-started/step-1.md');
    const result = convertFile(mdPath);

    assert.equal(result.title, 'Step 1: Connect to the Lab');
  });

  it('preserves template tokens in AST', () => {
    const mdPath = path.join(fixturesDocs, 'index.md');
    const result = convertFile(mdPath);
    const json = JSON.stringify(result.ast);

    assert.ok(json.includes('{[lab_standard_ip]}'));
    assert.ok(json.includes('{[lab_standard_password]}'));
  });

  it('parses GFM tables', () => {
    const mdPath = path.join(fixturesDocs, 'index.md');
    const result = convertFile(mdPath);
    const table = result.ast.children.find(n => n.type === 'table');

    assert.ok(table, 'expected a table node in the AST');
    assert.ok(table.children.length > 0);
  });

  it('parses GFM task lists', () => {
    const mdPath = path.join(fixturesDocs, 'getting-started/overview.md');
    const result = convertFile(mdPath);
    const list = result.ast.children.find(n => n.type === 'list');

    assert.ok(list, 'expected a list node');
    const items = list.children.filter(n => n.type === 'listItem');
    const checked = items.find(i => i.checked === true);
    const unchecked = items.find(i => i.checked === false);
    assert.ok(checked, 'expected a checked task list item');
    assert.ok(unchecked, 'expected an unchecked task list item');
  });

  it('parses fenced code blocks with language', () => {
    const mdPath = path.join(fixturesDocs, 'getting-started/step-1.md');
    const result = convertFile(mdPath);
    const code = result.ast.children.find(n => n.type === 'code' && n.lang === 'bash');

    assert.ok(code, 'expected a bash code block');
    assert.ok(code.value.length > 0);
  });

  it('parses strikethrough', () => {
    const mdPath = path.join(fixturesDocs, 'getting-started/step-1.md');
    const result = convertFile(mdPath);
    const json = JSON.stringify(result.ast);

    assert.ok(json.includes('"type":"delete"'), 'expected a strikethrough (delete) node');
  });
});

describe('rewriteImageUrls', () => {
  it('rewrites relative image path from a nested page to root-relative', () => {
    const ast = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'image', url: '../images/topology.png', alt: 'Diagram' },
          ],
        },
      ],
    };
    rewriteImageUrls(ast, 'getting-started/overview.md');
    assert.equal(ast.children[0].children[0].url, 'images/topology.png');
  });

  it('rewrites relative image path from root-level page', () => {
    const ast = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'image', url: 'images/diagram.png', alt: 'Diagram' },
          ],
        },
      ],
    };
    rewriteImageUrls(ast, 'index.md');
    assert.equal(ast.children[0].children[0].url, 'images/diagram.png');
  });

  it('leaves absolute URLs unchanged', () => {
    const ast = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'image', url: 'https://example.com/img.png', alt: 'External' },
          ],
        },
      ],
    };
    rewriteImageUrls(ast, 'getting-started/overview.md');
    assert.equal(ast.children[0].children[0].url, 'https://example.com/img.png');
  });

  it('leaves root-absolute paths unchanged', () => {
    const ast = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'image', url: '/images/logo.png', alt: 'Logo' },
          ],
        },
      ],
    };
    rewriteImageUrls(ast, 'getting-started/overview.md');
    assert.equal(ast.children[0].children[0].url, '/images/logo.png');
  });

  it('handles deeply nested images', () => {
    const ast = {
      type: 'root',
      children: [
        {
          type: 'blockquote',
          children: [
            {
              type: 'paragraph',
              children: [
                { type: 'image', url: '../images/note.png', alt: 'Note' },
              ],
            },
          ],
        },
      ],
    };
    rewriteImageUrls(ast, 'section/page.md');
    assert.equal(ast.children[0].children[0].children[0].url, 'images/note.png');
  });

  it('rewrites path from a deeply nested page', () => {
    const ast = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'image', url: '../../images/deep.png', alt: 'Deep' },
          ],
        },
      ],
    };
    rewriteImageUrls(ast, 'a/b/page.md');
    assert.equal(ast.children[0].children[0].url, 'images/deep.png');
  });
});

describe('convertAll', () => {
  it('converts all pages and writes JSON files', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [
      { title: 'Home', path: 'index.md' },
      { title: 'Overview', path: 'getting-started/overview.md' },
      { title: 'Step 1', path: 'getting-started/step-1.md' },
    ];

    const results = convertAll(pages, fixturesDocs, tmpOut);

    assert.equal(results.length, 3);

    // Check index.json at root
    const indexJson = JSON.parse(fs.readFileSync(path.join(tmpOut, 'index.json'), 'utf8'));
    assert.equal(indexJson.title, 'Sample Lab Documentation');
    assert.equal(indexJson.path, 'index');
    assert.ok(indexJson.ast);

    // Check nested page
    const overviewJson = JSON.parse(
      fs.readFileSync(path.join(tmpOut, 'getting-started/overview/index.json'), 'utf8')
    );
    assert.equal(overviewJson.title, 'Getting Started Overview');
    assert.equal(overviewJson.path, 'getting-started/overview');
  });

  it('skips missing markdown files with a warning', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [
      { title: 'Missing', path: 'nonexistent.md' },
      { title: 'Home', path: 'index.md' },
    ];

    const results = convertAll(pages, fixturesDocs, tmpOut);
    assert.equal(results.length, 1);
    assert.equal(results[0].path, 'index');
  });

  it('rewrites image URLs in output JSON', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [
      { title: 'Overview', path: 'getting-started/overview.md' },
    ];

    convertAll(pages, fixturesDocs, tmpOut);

    const overviewJson = JSON.parse(
      fs.readFileSync(path.join(tmpOut, 'getting-started/overview/index.json'), 'utf8')
    );
    const json = JSON.stringify(overviewJson.ast);
    // The original markdown has ../images/topology.png, should be rewritten to images/topology.png
    assert.ok(json.includes('"url":"images/topology.png"'), 'expected image URL to be rewritten to root-relative');
    assert.ok(!json.includes('../images'), 'expected no relative ../images paths');
  });

  it('uses h1 title from markdown over nav title', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [{ title: 'Nav Title', path: 'index.md' }];
    const results = convertAll(pages, fixturesDocs, tmpOut);

    // The h1 in index.md is "Sample Lab Documentation", not "Nav Title"
    assert.equal(results[0].title, 'Sample Lab Documentation');
  });
});
