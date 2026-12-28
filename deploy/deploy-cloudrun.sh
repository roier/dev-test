#!/usr/bin/env bash
set -euo pipefail

# Redeploy SMART Pump to GCP Cloud Run (scale-to-zero, Always Free tier)
# Usage:
#   ./deploy/deploy-cloudrun.sh
#   JWT_SECRET="$(openssl rand -hex 32)" ./deploy/deploy-cloudrun.sh

export PATH="$HOME/google-cloud-sdk/bin:$PATH"

PROJECT_ID="${PROJECT_ID:-portfolio-459323}"
REGION="${REGION:-us-west1}"
SERVICE="${SERVICE:-zerocopylabs}"
REPOSITORY="${REPOSITORY:-cloud-run-source-deploy}"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY}/${SERVICE}:latest"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

echo "Building container image: ${IMAGE}"
gcloud builds submit \
  --project="${PROJECT_ID}" \
  --config="${SCRIPT_DIR}/cloudbuild.yaml" \
  --ignore-file="${SCRIPT_DIR}/.gcloudignore" \
  "${ROOT_DIR}"

DEPLOY_ARGS=(
  --project="${PROJECT_ID}"
  --region="${REGION}"
  --image="${IMAGE}"
  --min-instances=0
  --max-instances=2
  --memory=256Mi
  --cpu=1
  --allow-unauthenticated
)

if [[ -n "${JWT_SECRET:-}" ]]; then
  DEPLOY_ARGS+=(--set-env-vars="NODE_ENV=production,SERVE_STATIC=true,JWT_SECRET=${JWT_SECRET}")
elif gcloud run services describe "${SERVICE}" --project="${PROJECT_ID}" --region="${REGION}" >/dev/null 2>&1; then
  # Preserve existing JWT_SECRET on subsequent deploys
  DEPLOY_ARGS+=(--update-env-vars="NODE_ENV=production,SERVE_STATIC=true")
else
  GENERATED_SECRET="$(openssl rand -hex 32)"
  DEPLOY_ARGS+=(--set-env-vars="NODE_ENV=production,SERVE_STATIC=true,JWT_SECRET=${GENERATED_SECRET}")
fi

echo "Deploying Cloud Run service: ${SERVICE} (${REGION})"
gcloud run deploy "${SERVICE}" "${DEPLOY_ARGS[@]}"

SERVICE_URL="$(gcloud run services describe "${SERVICE}" --project="${PROJECT_ID}" --region="${REGION}" --format='value(status.url)')"
echo "Live Cloud Run URL: ${SERVICE_URL}"
echo "Health check:"
curl -fsS "${SERVICE_URL}/api/health" && echo ""
