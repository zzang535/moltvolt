export async function register() {
  console.log('🔧 instrumentation.ts: register() called');
  console.log('🔧 NEXT_RUNTIME:', process.env.NEXT_RUNTIME);
  console.log('🔧 NODE_ENV:', process.env.NODE_ENV);

  // Next.js 15: NEXT_RUNTIME may not be set, check if we're on server
  if (typeof window === 'undefined') {
    console.log('🔧 Running on server side, starting worker...');
    const { startWorkerPolling } = await import('./lib/worker-polling');
    startWorkerPolling();
  } else {
    console.log('🔧 Running on client side, skipping worker');
  }
}
