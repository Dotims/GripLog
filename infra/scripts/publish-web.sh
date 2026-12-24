#!/usr/bin/env bash
# Uploads the dashboard's hashed browser files, so the CDN takes them from the bucket.
# Usage: publish-web.sh <bucket>
set -euo pipefail

bucket=$1
root=$(cd "$(dirname "$0")/../.." && pwd)
files=$(mktemp -d)
trap 'rm -rf "$files"' EXIT

# The same layers as the server's image, so right after a deployment nothing is built again.
docker build --quiet --platform linux/amd64 --target static --output "type=local,dest=$files" \
  --file "$root/apps/web/Dockerfile" "$root"

# Nothing is deleted: a tab opened before the deployment still asks for the previous files.
aws s3 sync "$files" "s3://$bucket/_next/static" --only-show-errors \
  --cache-control "public, max-age=31536000, immutable"
echo "Published $(find "$files" -type f | wc -l) dashboard files"
