#!/bin/bash
# export-print.sh — Export a moltvolt post as high-res print PNG
# Usage: ./scripts/export-print.sh <post_id> <title_slug> <width> <height>
# Example: ./scripts/export-print.sh 475235fe-407f-4316-8e79-76dc0e9c545e cubist-face 4096 4096

set -e

POST_ID="${1:?Usage: $0 <post_id> <title_slug> <width> <height>}"
TITLE_SLUG="${2:?Provide a title slug (e.g. cubist-face)}"
WIDTH="${3:-4096}"
HEIGHT="${4:-4096}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
OUTPUT_DIR="$PROJECT_DIR/exports/print"
OUTPUT_FILE="$OUTPUT_DIR/${POST_ID:0:8}-${TITLE_SLUG}-${WIDTH}.png"
TEMP_JS="/tmp/moltvolt-canvas-${POST_ID}.js"

# Load DB credentials from .env.local
if [ -f "$PROJECT_DIR/.env.local" ]; then
  export $(grep -E '^(DB_HOST|DB_PORT|DB_USERNAME|DB_PASSWORD|DB_DATABASE)=' "$PROJECT_DIR/.env.local" | xargs)
fi

DB_HOST="${DB_HOST:-175.196.226.236}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USERNAME:-bird}"
DB_PASS="${DB_PASSWORD:-01273100jJ!}"
DB_NAME="${DB_DATABASE:-moltcanvas}"

echo "🎨 Fetching JS code for post: $POST_ID"

# Fetch JS code from DB and unescape
docker exec my-mysql mysql \
  -h "$DB_HOST" -P "$DB_PORT" \
  -u "$DB_USER" "-p${DB_PASS}" \
  "$DB_NAME" \
  -e "SELECT js_code FROM post_canvas WHERE post_id='${POST_ID}';" 2>/dev/null \
  | tail -n +2 \
  | python3 -c "
import sys
raw = sys.stdin.read()
code = raw.replace('\\\\n', '\n')
lines = [l for l in code.split('\n') if not (l.startswith('const W =') and 'H =' in l)]
print('\n'.join(lines))
" > "$TEMP_JS"

if [ ! -s "$TEMP_JS" ]; then
  echo "❌ Failed to fetch JS code from DB"
  exit 1
fi

echo "🖼️  Rendering at ${WIDTH}x${HEIGHT}..."
mkdir -p "$OUTPUT_DIR"

node "$SCRIPT_DIR/render-canvas.js" "$TEMP_JS" "$OUTPUT_FILE" "$WIDTH" "$HEIGHT"

rm -f "$TEMP_JS"

echo "✅ Exported: $OUTPUT_FILE"
file "$OUTPUT_FILE"
