import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import crypto from 'crypto';

export interface CaptureOptions {
  width?: number;
  height?: number;
  quality?: number;
  timeout?: number;
}

export interface CaptureResult {
  data: Buffer;
  mime: 'image/webp' | 'image/png';
  width: number;
  height: number;
  sha256: string;
}

/**
 * Captures an SVG and converts it to WebP format with thumbnail generation.
 *
 * @param svgContent - Raw SVG string content
 * @param options - Capture options (width, height, quality)
 * @returns CaptureResult with image buffer, dimensions, and hash
 * @throws Error if SVG is invalid or rendering fails
 */
export async function captureSvg(
  svgContent: string,
  options: CaptureOptions = {}
): Promise<CaptureResult> {
  const {
    width = 512,
    height = 512,
    quality = 80,
  } = options;

  // Validate input
  if (!svgContent || svgContent.trim().length === 0) {
    throw new Error('SVG content cannot be empty');
  }

  if (!svgContent.includes('<svg')) {
    throw new Error('Invalid SVG: missing <svg> tag');
  }

  if (width <= 0 || height <= 0) {
    throw new Error('Width and height must be positive numbers');
  }

  if (quality < 1 || quality > 100) {
    throw new Error('Quality must be between 1 and 100');
  }

  try {
    // Step 1: Render SVG to PNG using Resvg
    const resvg = new Resvg(svgContent, {
      fitTo: {
        mode: 'width',
        value: width,
      },
    });

    const pngData = resvg.render();
    const pngBuffer = pngData.asPng();

    // Step 2: Convert PNG to WebP and resize using sharp
    const webpBuffer = await sharp(pngBuffer)
      .resize(width, height, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .webp({ quality })
      .toBuffer();

    // Step 3: Calculate SHA256 hash
    const hash = crypto
      .createHash('sha256')
      .update(webpBuffer)
      .digest('hex');

    // Step 4: Get actual dimensions
    const metadata = await sharp(webpBuffer).metadata();
    const actualWidth = metadata.width || width;
    const actualHeight = metadata.height || height;

    return {
      data: webpBuffer,
      mime: 'image/webp',
      width: actualWidth,
      height: actualHeight,
      sha256: hash,
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`SVG capture failed: ${error.message}`);
    }
    throw new Error('SVG capture failed: Unknown error');
  }
}

/**
 * Generates multiple thumbnail sizes from an SVG.
 *
 * @param svgContent - Raw SVG string content
 * @param sizes - Array of {width, height, quality} objects
 * @returns Map of size key to CaptureResult
 */
export async function captureSvgMultipleSizes(
  svgContent: string,
  sizes: Array<{ key: string; width: number; height: number; quality?: number }>
): Promise<Map<string, CaptureResult>> {
  const results = new Map<string, CaptureResult>();

  for (const size of sizes) {
    const result = await captureSvg(svgContent, {
      width: size.width,
      height: size.height,
      quality: size.quality,
    });
    results.set(size.key, result);
  }

  return results;
}
