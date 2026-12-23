#!/usr/bin/env bash
# Puts the demo accounts of a deployment back to their starting state, through its public API.
# Usage: seed-demo.sh <site url> <arn of the seed token secret>
set -euo pipefail

url=$1
secret=$2

SEED_TOKEN=$(aws secretsmanager get-secret-value --secret-id "$secret" \
  --query SecretString --output text)
# On GitHub Actions this keeps the token out of the log, whatever prints it later.
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::add-mask::$SEED_TOKEN"; fi
export SEED_TOKEN
export DEMO_EMAIL=${DEMO_EMAIL:-demo@griplog.dev}

npm run db:seed-demo --workspace @griplog/api -- --url "$url"
