#!/bin/bash

# Build JSON files for a local docs repo.
# Usage: ./build-local.sh <path-to-docs-repo-labdocs-dir> <output-name>
# Example: ./build-local.sh /Users/francian/source/pure-storage-activecluster-lab/labdocs pure-storage-activecluster-lab
#
# Output is written to <labdocs-dir>/json/<output-name>/

if [ -z "$1" ]; then
  echo "Usage: ./build-local.sh <path-to-labdocs-dir> [output-name]"
  echo "Example: ./build-local.sh /Users/francian/source/pure-storage-activecluster-lab/labdocs pure-storage-activecluster-lab"
  exit 1
fi

LABDOCS_DIR="$1"

# Derive output name: use second arg, or parent directory name + "-labdocs" suffix
if [ -n "$2" ]; then
  OUTPUT_NAME="$2"
else
  PARENT_DIR=$(basename "$(dirname "$LABDOCS_DIR")")
  case "$PARENT_DIR" in
    *-labdocs) OUTPUT_NAME="$PARENT_DIR" ;;
    *)         OUTPUT_NAME="${PARENT_DIR}-labdocs" ;;
  esac
fi

if [ ! -d "$LABDOCS_DIR/docs" ]; then
  echo "Error: $LABDOCS_DIR/docs not found"
  exit 1
fi

if [ ! -d "$LABDOCS_DIR/config" ]; then
  echo "Error: $LABDOCS_DIR/config not found"
  exit 1
fi

node src/index.js \
  --docs-dir "$LABDOCS_DIR/docs" \
  --config-dir "$LABDOCS_DIR/config" \
  --out-dir "$LABDOCS_DIR/json/$OUTPUT_NAME"
