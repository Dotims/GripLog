#!/usr/bin/env bash
# The whole deployment from a laptop: what the Deploy workflow does, in the same order.
# Usage: deploy-all.sh [cdk options], e.g. deploy-all.sh -c alertEmail=you@example.com
# Needs the AWS CLI signed in, Docker running, and `npm ci` done here and in the repository root.
set -euo pipefail

infra=$(cd "$(dirname "$0")/.." && pwd)
root=$(cd "$infra/.." && pwd)
cd "$infra"

# Both stacks: the deployment, and the roles GitHub Actions takes to repeat this on its own.
npx cdk deploy GripLog GripLogCi --require-approval never --outputs-file outputs.json "$@"
# By full path: one of the steps below runs in another folder.
output() { node --print "require('$infra/outputs.json').$1"; }
url=$(output GripLog.Url)

if [[ "${WEB:-true}" != "false" ]]; then
  "$infra/scripts/publish-web.sh" "$(output GripLog.StaticBucket)"
fi

# A path as the API address: the build asks the site it is served from.
(cd "$root/apps/mobile" &&
  EXPO_PUBLIC_DEMO=1 EXPO_PUBLIC_API_URL=/ EXPO_BASE_URL=/app \
    npx expo export --platform web --clear --output-dir dist)
"$infra/scripts/publish-app.sh" "$root/apps/mobile/dist" \
  "$(output GripLog.StaticBucket)" "$(output GripLog.DistributionId)"

(cd "$root" && "$infra/scripts/seed-demo.sh" "$url" "$(output GripLog.SeedTokenSecret)")

"$infra/scripts/smoke.sh" "$url"
echo "Live at $url"
echo "Deploy role: $(output GripLogCi.DeployRoleArn)"
echo "Seed role:   $(output GripLogCi.SeedRoleArn)"
