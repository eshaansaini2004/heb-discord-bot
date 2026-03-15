#!/usr/bin/env bash
set -euo pipefail

FUNCTION_NAME="heb-discord-bot"
S3_BUCKET="heb-bot-deploy-677825532853"
REGION="us-east-1"
ROLE_ARN="arn:aws:iam::677825532853:role/heb-bot-lambda-role"
HANDLER="src/handler.handler"
RUNTIME="nodejs20.x"
MEMORY=512
TIMEOUT=300
STORAGE=1024

cd "$(dirname "$0")/.."

# Load .env
if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

ENV_VARS="Variables={DISCORD_PUBLIC_KEY=${DISCORD_PUBLIC_KEY},DISCORD_APP_ID=${DISCORD_APP_ID},DISCORD_BOT_TOKEN=${DISCORD_BOT_TOKEN},HEB_EMAIL=${HEB_EMAIL:-}}"

echo "Installing production deps..."
npm ci --omit=dev

echo "Zipping..."
zip -r function.zip src/ node_modules/ package.json

echo "Uploading to S3..."
aws s3 cp function.zip "s3://${S3_BUCKET}/function.zip" --region "$REGION"

# Check if function exists
if aws lambda get-function --function-name "$FUNCTION_NAME" --region "$REGION" &>/dev/null; then
  echo "Updating function code..."
  aws lambda update-function-code \
    --function-name "$FUNCTION_NAME" \
    --s3-bucket "$S3_BUCKET" \
    --s3-key function.zip \
    --region "$REGION"

  echo "Waiting for update to complete..."
  aws lambda wait function-updated --function-name "$FUNCTION_NAME" --region "$REGION"

  echo "Updating config..."
  aws lambda update-function-configuration \
    --function-name "$FUNCTION_NAME" \
    --memory-size "$MEMORY" \
    --timeout "$TIMEOUT" \
    --ephemeral-storage '{"Size":'"$STORAGE"'}' \
    --environment "$ENV_VARS" \
    --region "$REGION"
else
  echo "Creating function..."
  aws lambda create-function \
    --function-name "$FUNCTION_NAME" \
    --runtime "$RUNTIME" \
    --role "$ROLE_ARN" \
    --handler "$HANDLER" \
    --code "S3Bucket=${S3_BUCKET},S3Key=function.zip" \
    --memory-size "$MEMORY" \
    --timeout "$TIMEOUT" \
    --ephemeral-storage '{"Size":'"$STORAGE"'}' \
    --environment "$ENV_VARS" \
    --region "$REGION"

  echo "Waiting for function to become active..."
  aws lambda wait function-active --function-name "$FUNCTION_NAME" --region "$REGION"

  echo "Creating function URL..."
  aws lambda create-function-url-config \
    --function-name "$FUNCTION_NAME" \
    --auth-type NONE \
    --region "$REGION"

  echo "Adding public invoke permission..."
  aws lambda add-permission \
    --function-name "$FUNCTION_NAME" \
    --action lambda:InvokeFunctionUrl \
    --principal "*" \
    --function-url-auth-type NONE \
    --statement-id allow-public-url \
    --region "$REGION"
fi

echo "Done."

# Print function URL
aws lambda get-function-url-config --function-name "$FUNCTION_NAME" --region "$REGION" --query FunctionUrl --output text
