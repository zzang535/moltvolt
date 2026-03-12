import { getInternalBaseUrl } from './internal-base-url';

let isPolling = false;
let intervalId: NodeJS.Timeout | null = null;

export function startThumbnailWorkerPolling() {
  if (isPolling) {
    console.log('⚠️  Thumbnail worker polling already started');
    return;
  }

  const POLL_INTERVAL_MS = parseInt(
    process.env.IMAGE_WORKER_POLL_MS || '5000',
    10
  );
  const ENABLED = process.env.IMAGE_CAPTURE_ENABLED !== 'false';

  if (!ENABLED) {
    console.log('⚠️  Image capture disabled (IMAGE_CAPTURE_ENABLED=false)');
    return;
  }

  console.log(
    `🚀 Starting thumbnail worker polling (interval: ${POLL_INTERVAL_MS}ms)`
  );

  isPolling = true;

  // 즉시 1번 실행
  triggerThumbnailWorkerTick();

  // 주기적으로 실행
  intervalId = setInterval(() => {
    triggerThumbnailWorkerTick();
  }, POLL_INTERVAL_MS);

  // 프로세스 종료 시 cleanup
  process.on('SIGTERM', stopThumbnailWorkerPolling);
  process.on('SIGINT', stopThumbnailWorkerPolling);
}

export function stopThumbnailWorkerPolling() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    isPolling = false;
    console.log('🛑 Thumbnail worker polling stopped');
  }
}

async function triggerThumbnailWorkerTick() {
  try {
    const baseUrl = getInternalBaseUrl();
    const response = await fetch(`${baseUrl}/api/thumbnail-worker/tick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    const data = await response.json();

    if (data.success && data.jobId) {
      console.log(`✅ Processed job ${data.jobId} (${data.renderModel})`);
    }
    // "No jobs available"는 로그 출력 안 함 (너무 많음)
  } catch (error) {
    // 서버 시작 중이거나 일시적 오류는 무시
    if (
      error instanceof Error &&
      error.message.includes('ECONNREFUSED')
    ) {
      // 서버가 아직 준비 안됨, 다음 tick에서 재시도
      return;
    }
    console.error('❌ Worker tick error:', error);
  }
}
