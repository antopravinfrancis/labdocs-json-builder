# labdocs-json-builder

Converts Markdown documentation files into AST JSON, replacing MkDocs as the build tool for LabDocs.

Instead of generating full HTML pages with theme chrome, this tool produces lightweight JSON files containing [mdast](https://github.com/syntax-tree/mdast) Abstract Syntax Trees — ready to be rendered by any frontend.

## Prerequisites

- **Node.js 20+** (for running locally)
- **Docker** (for containerized builds)

## Input Structure

The tool expects a docs repo with this layout (same as existing LabDocs repos):

```
your-docs-repo/
├── config/
│   ├── nav.yaml      # Page navigation order and structure
│   └── name.yaml     # Site/lab name
└── docs/
    ├── index.md
    ├── getting-started/
    │   ├── step-1.md
    │   └── step-2.md
    └── images/
        └── topology.png
```

### `config/nav.yaml`

Standard MkDocs nav format:

```yaml
nav:
  - Home: index.md
  - Getting Started:
    - Step 1: getting-started/step-1.md
    - Step 2: getting-started/step-2.md
```

### `config/name.yaml`

```yaml
My Lab Name
```

## Output

The build produces three types of files in the output directory:

### `manifest.json` — Navigation tree

```json
{
  "name": "My Lab Name",
  "nav": [
    { "title": "Home", "path": "index.md" },
    { "title": "Getting Started", "children": [
      { "title": "Step 1", "path": "getting-started/step-1.md" },
      { "title": "Step 2", "path": "getting-started/step-2.md" }
    ]}
  ]
}
```

### `<page>/index.json` — Per-page AST

Each markdown file produces a JSON file with its mdast AST:

```json
{
  "title": "Step 1",
  "ast": {
    "type": "root",
    "children": [
      {
        "type": "heading",
        "depth": 1,
        "children": [{ "type": "text", "value": "Step 1" }]
      },
      {
        "type": "paragraph",
        "children": [
          { "type": "text", "value": "Connect to " },
          { "type": "inlineCode", "value": "{[lab_standard_ip]}" }
        ]
      }
    ]
  },
  "path": "getting-started/step-1"
}
```

Template tokens like `{[lab_standard_ip]}` are preserved as-is — the Go webserver handles replacement at serve-time.

### `search-index.json` — Lunr.js search index

A pre-built [Lunr.js](https://lunrjs.com/) index with all page titles and body text, ready to load client-side.

## Usage

### Run locally with Node.js

```bash
node src/index.js \
  --docs-dir ./docs \
  --config-dir ./config \
  --out-dir ./json
```

### CLI Options

| Option | Default | Description |
|---|---|---|
| `--docs-dir` | `./docs` | Path to the markdown source files |
| `--config-dir` | `./config` | Path to `nav.yaml` and `name.yaml` |
| `--out-dir` | `./json` | Output directory for JSON files |

### Build a local docs repo

Use the `build-local.sh` script to build JSON files for any docs repo on your machine:

```bash
./build-local.sh /path/to/your-docs-repo/labdocs <output-name>
```

This passes `--docs-dir`, `--config-dir`, and `--out-dir` automatically based on the given labdocs directory. Output is written to `<labdocs-dir>/json/<output-name>/`.

For example, to build the Pure Storage ActiveCluster lab:

```bash
./build-local.sh /Users/francian/source/pure-storage-activecluster-lab/labdocs pure-lab
```

### Run with Docker

Build the image:

```bash
./build-container.sh
```

Run against your docs repo:

```bash
./dev.sh
```

Or manually:

```bash
docker run --rm -v "${PWD}":/documents labdocs-json
```

This mounts your current directory (docs repo) at `/documents` and outputs to `/documents/json`.

## Development

Run the test fixtures:

```bash
npm test
```

This converts the sample docs in `test/fixtures/simple-test-lab/` and writes output to `test/fixtures/simple-test-lab/labdocs/json/`.

## Supported Markdown

Parses [GitHub Flavored Markdown](https://github.github.com/gfm/) including:

- Headings, paragraphs, blockquotes
- Ordered and unordered lists
- Task lists (checkboxes)
- Tables
- Fenced code blocks with language hints
- Inline code, bold, italic, strikethrough
- Links and images
- Autolinks
- Horizontal rules
