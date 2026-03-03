import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import lunr from 'lunr';
import { buildSearchIndex } from '../src/search.js';

const tmpOut = path.resolve('test/tmp-search-output');

function makePage(title, bodyText, pagePath) {
  return {
    title,
    path: pagePath,
    ast: {
      type: 'root',
      children: [
        {
          type: 'heading',
          depth: 1,
          children: [{ type: 'text', value: title }],
        },
        {
          type: 'paragraph',
          children: [{ type: 'text', value: bodyText }],
        },
      ],
    },
  };
}

describe('buildSearchIndex', () => {
  it('writes search-index.json to output directory', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [makePage('Home', 'Welcome to the lab.', 'index')];
    buildSearchIndex(pages, tmpOut);

    const outputFile = path.join(tmpOut, 'search-index.json');
    assert.ok(fs.existsSync(outputFile));
  });

  it('produces valid JSON with index and documents', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [
      makePage('Home', 'Welcome to the lab.', 'index'),
      makePage('Setup', 'Install the dependencies.', 'setup'),
    ];
    buildSearchIndex(pages, tmpOut);

    const data = JSON.parse(fs.readFileSync(path.join(tmpOut, 'search-index.json'), 'utf8'));
    assert.ok(data.index, 'expected an index property');
    assert.ok(Array.isArray(data.documents), 'expected a documents array');
    assert.equal(data.documents.length, 2);
  });

  it('documents contain title and path', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [makePage('Home', 'Welcome.', 'index')];
    buildSearchIndex(pages, tmpOut);

    const data = JSON.parse(fs.readFileSync(path.join(tmpOut, 'search-index.json'), 'utf8'));
    assert.equal(data.documents[0].title, 'Home');
    assert.equal(data.documents[0].path, 'index');
  });

  it('produces a loadable lunr index', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [
      makePage('Home', 'Welcome to the sample lab environment.', 'index'),
      makePage('Networking', 'Configure the switches and routers.', 'networking'),
    ];
    buildSearchIndex(pages, tmpOut);

    const data = JSON.parse(fs.readFileSync(path.join(tmpOut, 'search-index.json'), 'utf8'));
    const idx = lunr.Index.load(data.index);

    const results = idx.search('switches');
    assert.ok(results.length > 0, 'expected search results for "switches"');
    assert.equal(results[0].ref, 'networking');
  });

  it('indexes code blocks and tables', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [{
      title: 'Commands',
      path: 'commands',
      ast: {
        type: 'root',
        children: [
          { type: 'code', lang: 'bash', value: 'kubectl get pods' },
          {
            type: 'table',
            children: [
              { type: 'tableRow', children: [
                { type: 'tableCell', children: [{ type: 'text', value: 'Field' }] },
                { type: 'tableCell', children: [{ type: 'text', value: 'Value' }] },
              ]},
              { type: 'tableRow', children: [
                { type: 'tableCell', children: [{ type: 'text', value: 'Port' }] },
                { type: 'tableCell', children: [{ type: 'text', value: '8080' }] },
              ]},
            ],
          },
        ],
      },
    }];
    buildSearchIndex(pages, tmpOut);

    const data = JSON.parse(fs.readFileSync(path.join(tmpOut, 'search-index.json'), 'utf8'));
    const idx = lunr.Index.load(data.index);

    const codeResults = idx.search('kubectl');
    assert.ok(codeResults.length > 0, 'expected code block content to be indexed');

    const tableResults = idx.search('8080');
    assert.ok(tableResults.length > 0, 'expected table content to be indexed');
  });

  it('indexes image alt text', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [{
      title: 'Topology',
      path: 'topology',
      ast: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [
              { type: 'image', alt: 'Network Diagram showing spine and leaf switches', url: 'topology.png' },
            ],
          },
        ],
      },
    }];
    buildSearchIndex(pages, tmpOut);

    const data = JSON.parse(fs.readFileSync(path.join(tmpOut, 'search-index.json'), 'utf8'));
    const idx = lunr.Index.load(data.index);

    const results = idx.search('spine');
    assert.ok(results.length > 0, 'expected image alt text to be indexed');
    assert.equal(results[0].ref, 'topology');
  });

  it('handles pages with empty AST', (t) => {
    fs.mkdirSync(tmpOut, { recursive: true });
    t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

    const pages = [{
      title: 'Empty',
      path: 'empty',
      ast: { type: 'root', children: [] },
    }];

    assert.doesNotThrow(() => buildSearchIndex(pages, tmpOut));
  });
});
