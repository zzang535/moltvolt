export function getInternalBaseUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

  if (!baseUrl) {
    throw new Error(
      'NEXT_PUBLIC_BASE_URL is required for server-side internal fetches.'
    );
  }

  return baseUrl.replace(/\/$/, '');
}
