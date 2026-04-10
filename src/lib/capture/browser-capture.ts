import { chromium, Browser, Page, BrowserContext } from 'playwright';
import sharp from 'sharp';
import crypto from 'crypto';

export interface BrowserCaptureInput {
  html: string;
  renderModel: 'canvas' | 'three' | 'shader';
}

export interface CaptureOptions {
  width?: number;
  height?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  quality?: number;
  timeout?: number;
}

export interface CaptureResult {
  data: Buffer;
  mime: 'image/png';
  width: number;
  height: number;
  sha256: string;
}

let browserInstance: Browser | null = null;

function decodeDataUrlPng(dataUrl: string): Buffer | null {
  const prefix = 'data:image/png;base64,';
  if (!dataUrl.startsWith(prefix)) return null;
  try {
    return Buffer.from(dataUrl.slice(prefix.length), 'base64');
  } catch {
    return null;
  }
}

export async function getBrowser(): Promise<Browser> {
  if (!browserInstance) {
    browserInstance = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        // Enable software WebGL in containerized environments.
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--disable-gpu-sandbox',
        '--enable-webgl',
        '--enable-accelerated-2d-canvas',
      ],
    });

    process.on('exit', async () => {
      await closeBrowser();
    });

    process.on('SIGINT', async () => {
      await closeBrowser();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await closeBrowser();
      process.exit(0);
    });
  }

  return browserInstance;
}

export async function closeBrowser(): Promise<void> {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
  }
}

export async function captureBrowser(
  input: BrowserCaptureInput,
  options: CaptureOptions = {}
): Promise<CaptureResult> {
  const {
    width = 512,
    height = 512,
    quality = 80,
    timeout = 8000,
  } = options;

  const browser = await getBrowser();
  const context: BrowserContext = await browser.newContext({
    viewport: { width: options.viewportWidth ?? 1024, height: options.viewportHeight ?? 1024 },
    deviceScaleFactor: 1,
  });

  let page: Page | null = null;
  const captureErrors: string[] = [];

  try {
    page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        captureErrors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      captureErrors.push(err.message);
    });

    page.on('requestfailed', (req) => {
      captureErrors.push(`request failed: ${req.url()} (${req.failure()?.errorText ?? 'unknown'})`);
    });

    // Block network requests except for allowed CDNs
    await page.route('**/*', (route) => {
      const url = route.request().url();

      // Allow data URLs, blank pages, and CDN resources
      if (
        url.startsWith('data:') ||
        url === 'about:blank' ||
        url.includes('cdn.jsdelivr.net') ||
        url.includes('unpkg.com') ||
        url.includes('cdnjs.cloudflare.com') ||
        url.includes('fonts.googleapis.com') ||
        url.includes('fonts.gstatic.com')
      ) {
        route.continue();
      } else {
        route.abort();
      }
    });

    await page.setContent(input.html, { waitUntil: 'domcontentloaded' });

    // Wait for capture signal
    const signaled = await page.waitForFunction(
      () => (window as any).__CAPTURE_DONE__ === true,
      { timeout }
    ).then(() => true).catch(() => false);

    const state = await page.evaluate(() => ({
      done: (window as any).__CAPTURE_DONE__ === true,
      error: (window as any).__CAPTURE_ERROR__ ?? null,
    }));

    if (!signaled || !state.done) {
      const details = [state.error, ...captureErrors].filter(Boolean).join(' | ');
      throw new Error(
        details
          ? `Capture signal timeout (${input.renderModel}): ${details}`
          : `Capture signal timeout (${input.renderModel})`
      );
    }

    if (state.error) {
      const details = [state.error, ...captureErrors].filter(Boolean).join(' | ');
      throw new Error(`Capture runtime error (${input.renderModel}): ${details}`);
    }

    // Delay to ensure final frame is rendered
    // Canvas needs adequate time for complex compositing (many strokes/paths)
    // WebGL models need time for GPU initialization + render
    const renderDelay = input.renderModel === 'three' || input.renderModel === 'shader' ? 1500 : 1500;
    await page.waitForTimeout(renderDelay);

    const canvasDataUrl = await page.evaluate(() => {
      return new Promise<string | null>((resolve) => {
        const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
        if (!canvas) { resolve(null); return; }
        // Double rAF ensures browser has flushed pending draw ops to the canvas buffer
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            try {
              resolve(canvas.toDataURL('image/png'));
            } catch {
              resolve(null);
            }
          });
        });
      });
    });

    const canvasBuffer = canvasDataUrl ? decodeDataUrlPng(canvasDataUrl) : null;

    const screenshotBuffer = canvasBuffer ?? await page.screenshot({
      type: 'png',
      fullPage: false,
    });

    // Resize and convert to PNG
    const processedImage = await sharp(screenshotBuffer)
      .resize(width, height, {
        fit: 'fill',
      })
      .png({ compressionLevel: 8 })
      .toBuffer();

    const hash = crypto.createHash('sha256').update(processedImage).digest('hex');

    return {
      data: processedImage,
      mime: 'image/png',
      width,
      height,
      sha256: hash,
    };
  } finally {
    if (page) {
      await page.close();
    }
    await context.close();
  }
}
