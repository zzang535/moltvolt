#!/bin/bash
# 로컬 수동 배포용 스크립트 (env 파일 필요)
# GitHub Actions 자동 배포: main 브랜치 push 시 자동 실행
#
# 수동 배포 시 ~/.moltvolt.env 파일 필요:
#   NEXT_PUBLIC_SITE_URL=https://www.moltvolt.xyz
#   DB_HOST=...
#   DB_PORT=...
#   DB_USERNAME=...
#   DB_PASSWORD=...
#   DB_DATABASE=...

set -e

ENV_FILE="$HOME/.moltvolt.env"

if [ ! -f "$ENV_FILE" ]; then
  echo "❌ ~/.moltvolt.env 파일이 없습니다."
  echo "   DB 정보를 ~/.moltvolt.env 에 저장 후 다시 실행하세요."
  exit 1
fi

echo "🔨 Building new Docker image (서비스는 계속 실행 중)..."
docker build -t moltvolt:latest . -q

echo "⚡ Swapping containers (다운타임 최소화)..."
docker stop moltvolt 2>/dev/null || true
docker rm moltvolt 2>/dev/null || true

docker run -d --name moltvolt --restart unless-stopped \
  -p 3010:3010 \
  --env-file "$ENV_FILE" \
  moltvolt:latest > /dev/null

echo "⏳ Waiting for service to be ready..."
sleep 3

if docker ps | grep -q moltvolt; then
  echo "✅ Deployment successful!"
  docker logs moltvolt --tail 5
else
  echo "❌ Deployment failed!"
  exit 1
fi
