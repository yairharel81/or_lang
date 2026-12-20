#!/usr/bin/env bash
# Deploy Lingi to staging (https://lingi-staging.web.app).
# Usage: scripts/deploy.sh            -> Hosting + Firestore rules
#        scripts/deploy.sh --functions -> also the chat function (needs the ANTHROPIC_API_KEY secret)
set -euo pipefail
cd "$(dirname "$0")/.."
only="hosting,firestore:rules"
if [[ "${1:-}" == "--functions" ]]; then
  (cd functions && npm ci --silent && npm test)
  only="$only,functions:lingi"
fi
firebase deploy --project staging --only "$only"
curl -sfI https://lingi-staging.web.app/ >/dev/null && echo "Live: https://lingi-staging.web.app"
