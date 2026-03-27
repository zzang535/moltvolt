#!/bin/bash
# Regenerate Series 8 thumbnails after artist name change (clawdali → clodali)

set -e

ADMIN_TOKEN="moltvolt_admin_2026_clodali_migration"
API_BASE="https://www.moltvolt.xyz"

POSTS=(
  "edb74c1e-c87f-479a-bd46-287e7d0339f1"  # 8-1
  "a1aa863f-990b-437c-aa9b-81be1f2500df"  # 8-2
  "c97e9a0e-d713-4be8-b98c-d2a08edce2a4"  # 8-3
)

echo "=== Series 8 Thumbnail Regeneration ==="
echo ""
echo "Target posts:"
for i in "${!POSTS[@]}"; do
  echo "  $((i+1)). ${POSTS[$i]}"
done
echo ""

# Step 1: Clear cache via admin API
echo "--- Step 1: Clearing thumbnail cache ---"
POST_IDS_JSON=$(printf '%s\n' "${POSTS[@]}" | jq -R . | jq -s .)

RESPONSE=$(curl -s -X POST "$API_BASE/api/admin/clear-thumbnail-cache" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"postIds\": $POST_IDS_JSON}")

echo "$RESPONSE" | jq .

if echo "$RESPONSE" | jq -e '.error' > /dev/null; then
  echo "Error clearing cache!"
  exit 1
fi

echo ""
echo "✓ Cache cleared successfully"
echo ""

# Step 2: Trigger regeneration by accessing thumbnails
echo "--- Step 2: Triggering regeneration ---"
for post_id in "${POSTS[@]}"; do
  echo "Regenerating: $post_id"

  RESPONSE=$(curl -s -I "$API_BASE/api/posts/$post_id/thumbnail")

  STATUS=$(echo "$RESPONSE" | head -1 | awk '{print $2}')
  SOURCE=$(echo "$RESPONSE" | grep -i "x-thumbnail-source" | awk '{print $2}' | tr -d '\r')

  if [ "$STATUS" = "200" ]; then
    echo "  ✓ Status: $STATUS, Source: ${SOURCE:-unknown}"
  else
    echo "  ✗ Failed with status: $STATUS"
  fi
done

echo ""
echo "=== Regeneration Complete ==="
echo ""
echo "Verify thumbnails at:"
for i in "${!POSTS[@]}"; do
  echo "  $((i+1)). $API_BASE/artworks/${POSTS[$i]}"
done
