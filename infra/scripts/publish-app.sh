#!/usr/bin/env bash
# Uploads the phone app's browser build and tells the CDN that the page changed.
# Usage: publish-app.sh <export directory> <bucket> <distribution id> [folder, default "app"]
set -euo pipefail

dist=$1
bucket=$2
distribution=$3
folder=${4:-app}
target="s3://$bucket/$folder"

# File names under these two folders carry a hash of their content: safe to keep for a year.
aws s3 sync "$dist" "$target" --delete --exclude "*" --include "_expo/*" --include "assets/*" \
  --cache-control "public, max-age=31536000, immutable"
# The page and the few unhashed files point at the hashed ones, so they go last and are never kept.
aws s3 sync "$dist" "$target" --delete --exclude "_expo/*" --exclude "assets/*" \
  --cache-control "no-cache"

aws cloudfront create-invalidation --distribution-id "$distribution" --paths "/$folder/*" \
  --query "Invalidation.Id" --output text
