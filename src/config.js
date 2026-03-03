import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

/**
 * Reads nav.yaml and name.yaml from the config directory.
 * Returns { name: string, nav: NavItem[] }
 *
 * NavItem is either:
 *   { title: string, path: string }           — a page
 *   { title: string, children: NavItem[] }    — a section
 */
export function readConfig(configDir) {
  const navPath = path.join(configDir, 'nav.yaml');
  const namePath = path.join(configDir, 'name.yaml');

  if (!fs.existsSync(navPath)) {
    throw new Error(`nav.yaml not found at ${navPath}`);
  }
  if (!fs.existsSync(namePath)) {
    throw new Error(`name.yaml not found at ${namePath}`);
  }

  const navRaw = yaml.load(fs.readFileSync(navPath, 'utf8'));
  const nameRaw = yaml.load(fs.readFileSync(namePath, 'utf8'));

  const name = typeof nameRaw === 'string' ? nameRaw.trim() : String(nameRaw).trim();
  const nav = parseNav(navRaw);

  return { name, nav };
}

/**
 * Parse the MkDocs-style nav YAML into a normalized structure.
 *
 * MkDocs nav format (from nav.yaml):
 *   nav:
 *     - Home: index.md
 *     - Getting Started:
 *       - Step 1: getting-started/step-1.md
 *       - Step 2: getting-started/step-2.md
 *
 * Output:
 *   [
 *     { title: "Home", path: "index.md" },
 *     { title: "Getting Started", children: [
 *       { title: "Step 1", path: "getting-started/step-1.md" },
 *       { title: "Step 2", path: "getting-started/step-2.md" }
 *     ]}
 *   ]
 */
function parseNav(navYaml) {
  // nav.yaml may have a top-level "nav:" key or be the array directly
  const items = Array.isArray(navYaml) ? navYaml : navYaml?.nav;

  if (!Array.isArray(items)) {
    throw new Error('nav.yaml must contain a "nav" array or be an array at the top level');
  }

  return items.map(parseNavItem);
}

function parseNavItem(item) {
  if (typeof item === 'string') {
    // Bare string like "index.md" — use filename as title
    return { title: titleFromPath(item), path: item };
  }

  if (typeof item === 'object' && item !== null) {
    const keys = Object.keys(item);
    if (keys.length !== 1) {
      throw new Error(`Invalid nav item: expected single key, got ${JSON.stringify(item)}`);
    }

    const title = keys[0];
    const value = item[title];

    if (typeof value === 'string') {
      // "Home: index.md" → page
      return { title, path: value };
    }

    if (Array.isArray(value)) {
      // "Getting Started: [...]" → section with children
      return { title, children: value.map(parseNavItem) };
    }

    throw new Error(`Invalid nav value for "${title}": ${JSON.stringify(value)}`);
  }

  throw new Error(`Invalid nav item: ${JSON.stringify(item)}`);
}

function titleFromPath(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  return base.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Collect all .md file paths from the nav tree (flattened, in order).
 */
export function collectPaths(navItems) {
  const paths = [];
  for (const item of navItems) {
    if (item.path) {
      paths.push(item);
    }
    if (item.children) {
      paths.push(...collectPaths(item.children));
    }
  }
  return paths;
}
