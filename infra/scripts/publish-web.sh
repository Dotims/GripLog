#!/usr/bin/env bash
# Uploads the dashboard's hashed browser files, so the CDN takes them from the bucket.
# Usage: publish-web.sh <bucket>, right after `cdk deploy` on the same machine.
set -euo pipefail

bucket=$1
infra=$(cd "$(dirname "$0")/.." && pwd)

# Out of the very image that was deployed: a second build could give the files other names.
hash=$(node --print "Object.entries(require('$infra/cdk.out/GripLog.assets.json').dockerImages)
  .find(([, image]) => image.source.dockerFile === 'apps/web/Dockerfile')[0]")
image="cdkasset-$hash"
if ! docker image inspect "$image" > /dev/null 2>&1; then
  # CDK builds nothing when it has pushed the same image before.
  echo "The dashboard did not change, so its files are in the bucket already"
  exit 0
fi

files=$(mktemp -d)
container=$(docker create "$image")
trap 'docker rm "$container" > /dev/null; rm -rf "$files"' EXIT
docker cp --quiet "$container:/app/apps/web/.next/static/." "$files"

# Nothing is deleted: a tab opened before the deployment still asks for the previous files.
aws s3 sync "$files" "s3://$bucket/_next/static" --only-show-errors \
  --cache-control "public, max-age=31536000, immutable"
echo "Published $(find "$files" -type f | wc -l) dashboard files"
