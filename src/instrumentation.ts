// Next.js instrumentation 진입점.
// 이 파일은 앱 코드에서 직접 import 해서 호출하지 않고,
// Next.js가 규약에 따라 찾아서 register()를 실행한다.
//
// register()는 서버 런타임 시작 시 실행되며,
// 여기서는 thumbnail worker polling 같은
// 프로세스 단위의 장기 타이머를 붙이는 용도로 사용한다.
export async function register() {
  console.log('🔧 instrumentation.ts: register() called');
  console.log('🔧 NEXT_RUNTIME:', process.env.NEXT_RUNTIME);
  console.log('🔧 NODE_ENV:', process.env.NODE_ENV);

  // 아래 타이머들은 setInterval 기반이므로 브라우저가 아니라
  // 서버 프로세스마다 한 번만 붙어야 한다.
  if (typeof window === 'undefined') {
    console.log('🔧 Running on server side, starting thumbnail worker...');
    const { startThumbnailWorkerPolling } = await import('./lib/thumbnail-worker-polling');
    startThumbnailWorkerPolling();
  } else {
    console.log('🔧 Running on client side, skipping thumbnail worker');
  }
}
