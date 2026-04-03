import { createHash } from 'crypto';
import type { RenderModel, SvgPayload, CanvasPayload, ThreePayload, ShaderPayload } from '@/types/post';
import { captureSvg } from './svg-capture';
import { captureBrowser } from './browser-capture';
import { generateCanvasHTML, generateThreeHTML, generateShaderHTML } from './html-templates';

/**
 * Result of a successful capture operation
 */
export interface CaptureResult {
  data: Buffer;
  mime: 'image/png';
  width: number;
  height: number;
  sha256: string;
}

/**
 * Capture options for controlling size, quality, and timeout
 */
export interface CaptureOptions {
  width?: number;           // default: 512
  height?: number;          // default: 512
  viewportWidth?: number;   // default: 1024
  viewportHeight?: number;  // default: 1024
  quality?: number;         // default: 80
  timeout?: number;         // default: 8000ms
}

/**
 * Unified capture entry point that routes to model-specific implementations
 *
 * Routes based on render model:
 * - 'svg': Direct server-side rendering via resvg/sharp
 * - 'canvas': Headless browser execution
 * - 'three': Headless browser with WebGL
 * - 'shader': Headless browser with WebGL2
 */
export async function captureThumbForPost(
  postId: string,
  renderModel: RenderModel,
  payload: unknown,
  options: CaptureOptions = {}
): Promise<CaptureResult> {
  const width = options.width ?? 512;
  const height = options.height ?? 512;
  const quality = options.quality ?? 80;
  // Longer timeout for Three.js and Shader (CDN loading + WebGL initialization)
  const defaultTimeout = (renderModel === 'three' || renderModel === 'shader') ? 15000 : 8000;
  const timeout = options.timeout ?? defaultTimeout;

  switch (renderModel) {
    case 'svg': {
      const svgPayload = payload as SvgPayload;
      if (!svgPayload.svg_sanitized) {
        throw new Error('SVG content is missing');
      }
      return await captureSvg(svgPayload.svg_sanitized, { width, height, quality });
    }

    case 'canvas': {
      const canvasPayload = payload as CanvasPayload;
      if (!canvasPayload.js_code) {
        throw new Error('Canvas code is missing');
      }
      const cw = canvasPayload.width || 1024;
      const ch = canvasPayload.height || 1024;
      const html = generateCanvasHTML(canvasPayload.js_code, cw, ch);
      const vw = options.viewportWidth ?? cw;
      const vh = options.viewportHeight ?? ch;
      return await captureBrowser({ html, renderModel: 'canvas' }, { width, height, viewportWidth: vw, viewportHeight: vh, quality, timeout });
    }

    case 'three': {
      const threePayload = payload as ThreePayload;
      if (!threePayload.js_code) {
        throw new Error('Three.js code is missing');
      }
      const html = generateThreeHTML(
        threePayload.js_code,
        threePayload.renderer_opts
      );
      const vw = options.viewportWidth ?? 1024;
      const vh = options.viewportHeight ?? 1024;
      return await captureBrowser({ html, renderModel: 'three' }, { width, height, viewportWidth: vw, viewportHeight: vh, quality, timeout });
    }

    case 'shader': {
      const shaderPayload = payload as ShaderPayload;
      if (!shaderPayload.fragment_code) {
        throw new Error('Shader fragment code is missing');
      }
      const html = generateShaderHTML(
        shaderPayload.fragment_code,
        shaderPayload.vertex_code || undefined,
        shaderPayload.uniforms
      );
      const vw = options.viewportWidth ?? 1024;
      const vh = options.viewportHeight ?? 1024;
      return await captureBrowser({ html, renderModel: 'shader' }, { width, height, viewportWidth: vw, viewportHeight: vh, quality, timeout });
    }

    default:
      throw new Error(`Unknown render model: ${renderModel}`);
  }
}

// Re-export types for convenience
export type { RenderModel } from '@/types/post';
