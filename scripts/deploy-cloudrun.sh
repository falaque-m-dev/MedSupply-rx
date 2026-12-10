#!/usr/bin/env bash
set -euo pipefail

: "${PROJECT_ID:?Set PROJECT_ID}"
REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-medsupply}"
SECRET="${GEMINI_SECRET:-gemini-api-key}"

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com aiplatform.googleapis.com --project "$PROJECT_ID"

ENV_VARS="NODE_ENV=production,TRUST_PROXY=true,FORCE_HTTPS=true,GOOGLE_CLOUD_PROJECT=$PROJECT_ID,GOOGLE_CLOUD_LOCATION=${AI_LOCATION:-global}"
ARGS=(--project "$PROJECT_ID" --region "$REGION" --source . --allow-unauthenticated
  --max-instances 1 --memory 512Mi --cpu 1 --port 8080)

if gcloud secrets describe "$SECRET" --project "$PROJECT_ID" >/dev/null 2>&1; then
  ARGS+=(--set-secrets "GEMINI_API_KEY=$SECRET:latest" --set-env-vars "$ENV_VARS")
else
  ARGS+=(--set-env-vars "$ENV_VARS,GOOGLE_GENAI_USE_VERTEXAI=true")
fi

gcloud run deploy "$SERVICE" "${ARGS[@]}"
gcloud run services describe "$SERVICE" --project "$PROJECT_ID" --region "$REGION" --format 'value(status.url)'
