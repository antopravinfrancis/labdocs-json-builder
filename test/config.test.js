import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readConfig, collectPaths } from '../src/config.js';

const fixturesConfig = path.resolve('test/fixtures/simple-test-lab/labdocs/config');
const tmpDir = path.resolve('test/tmp-config');

describe('readConfig', () => {
  it('reads name and nav from fixture config', () => {
    const config = readConfig(fixturesConfig);

    assert.equal(config.name, 'Sample Lab Documentation');
    assert.ok(Array.isArray(config.nav));
    assert.equal(config.nav.length, 2);
  });

  it('parses simple page nav items', () => {
    const config = readConfig(fixturesConfig);
    const home = config.nav[0];

    assert.equal(home.title, 'Home');
    assert.equal(home.path, 'index.md');
  });

  it('parses section nav items with children', () => {
    const config = readConfig(fixturesConfig);
    const section = config.nav[1];

    assert.equal(section.title, 'Getting Started');
    assert.ok(Array.isArray(section.children));
    assert.equal(section.children.length, 2);
    assert.equal(section.children[0].title, 'Overview');
    assert.equal(section.children[0].path, 'getting-started/overview.md');
    assert.equal(section.children[1].title, 'Step 1');
    assert.equal(section.children[1].path, 'getting-started/step-1.md');
  });

  it('throws if nav.yaml is missing', () => {
    assert.throws(
      () => readConfig('/nonexistent/path'),
      /nav\.yaml not found/
    );
  });

  it('throws if name.yaml is missing', (t) => {
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'nav.yaml'), 'nav:\n  - Home: index.md\n');

    t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

    assert.throws(
      () => readConfig(tmpDir),
      /name\.yaml not found/
    );
  });

  it('throws if nav.yaml has no nav array', (t) => {
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'nav.yaml'), 'title: not a nav\n');
    fs.writeFileSync(path.join(tmpDir, 'name.yaml'), 'Test Lab\n');

    t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

    assert.throws(
      () => readConfig(tmpDir),
      /nav\.yaml must contain/
    );
  });

  it('handles nav.yaml as a bare array (no top-level key)', (t) => {
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'nav.yaml'), '- Home: index.md\n');
    fs.writeFileSync(path.join(tmpDir, 'name.yaml'), 'Test Lab\n');

    t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

    const config = readConfig(tmpDir);
    assert.equal(config.name, 'Test Lab');
    assert.equal(config.nav.length, 1);
    assert.equal(config.nav[0].title, 'Home');
    assert.equal(config.nav[0].path, 'index.md');
  });

  it('trims whitespace from name', (t) => {
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'nav.yaml'), '- Home: index.md\n');
    fs.writeFileSync(path.join(tmpDir, 'name.yaml'), '  Spacey Name  \n');

    t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

    const config = readConfig(tmpDir);
    assert.equal(config.name, 'Spacey Name');
  });
});

describe('collectPaths', () => {
  it('flattens nav tree into ordered page list', () => {
    const config = readConfig(fixturesConfig);
    const paths = collectPaths(config.nav);

    assert.equal(paths.length, 3);
    assert.equal(paths[0].path, 'index.md');
    assert.equal(paths[1].path, 'getting-started/overview.md');
    assert.equal(paths[2].path, 'getting-started/step-1.md');
  });

  it('returns empty array for empty nav', () => {
    const paths = collectPaths([]);
    assert.deepEqual(paths, []);
  });

  it('handles deeply nested sections', () => {
    const nav = [
      { title: 'A', children: [
        { title: 'B', children: [
          { title: 'C', path: 'deep.md' }
        ]}
      ]}
    ];
    const paths = collectPaths(nav);
    assert.equal(paths.length, 1);
    assert.equal(paths[0].path, 'deep.md');
  });

  it('skips sections without paths', () => {
    const nav = [
      { title: 'Section Only', children: [] },
      { title: 'Page', path: 'page.md' },
    ];
    const paths = collectPaths(nav);
    assert.equal(paths.length, 1);
    assert.equal(paths[0].path, 'page.md');
  });
});
