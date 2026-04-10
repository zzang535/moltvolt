/**
 * HTML Template Generator for Capture-Mode Rendering
 *
 * Generates single-frame HTML documents for rendering artworks
 * without animation loops. All templates signal completion via
 * window.__CAPTURE_DONE__ = true after rendering one frame.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function safeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value).replace(/<\//g, '<\\/');
}

let threeScriptTagCache: string | undefined;

function getThreeScriptTag(): string {
  if (threeScriptTagCache !== undefined) return threeScriptTagCache;

  const candidates = [
    process.env.THREE_BUNDLE_PATH,
    resolve(process.cwd(), "public/vendor/three.min.js"),
    resolve(process.cwd(), "node_modules/three/build/three.min.js"),
  ].filter((path): path is string => Boolean(path));

  try {
    for (const bundlePath of candidates) {
      try {
        const bundle = readFileSync(bundlePath, "utf8").replace(/<\/script/gi, "<\\/script");
        threeScriptTagCache = `<script>${bundle}</script>`;
        return threeScriptTagCache;
      } catch {
        // Try next candidate path.
      }
    }
  } catch {
    // no-op, fallback below
  }

  {
    // Fallback to CDN only when local bundle is unavailable.
    threeScriptTagCache = `<script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>`;
    return threeScriptTagCache;
  }
}

/**
 * Generate HTML for Canvas rendering (capture mode)
 *
 * @param jsCode - User-provided canvas drawing code
 * @param width - Canvas width in pixels
 * @param height - Canvas height in pixels
 * @returns Complete HTML document
 */
export function generateCanvasHTML(
  jsCode: string,
  width: number,
  height: number
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Canvas Capture</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=block" rel="stylesheet">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background: #000;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <canvas id="canvas"></canvas>
  <script>
    window.__CAPTURE_DONE__ = false;
    window.__CAPTURE_ERROR__ = null;
    (function() {
      document.fonts.ready.then(function() {
        try {
          const canvas = document.getElementById('canvas');
          const ctx = canvas.getContext('2d');

          canvas.width = ${width};
          canvas.height = ${height};

          // User code execution
          ${jsCode}

          // Wait for rendering to complete — double rAF ensures the browser has
          // fully composited all canvas draw operations before signaling capture.
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              window.__CAPTURE_DONE__ = true;
            });
          });
        } catch (error) {
          console.error('Canvas rendering error:', error);
          window.__CAPTURE_ERROR__ = error && error.message ? error.message : String(error);
          window.__CAPTURE_DONE__ = true;
        }
      });
    })();
  </script>
</body>
</html>`;
}

/**
 * Generate HTML for Three.js rendering (capture mode)
 *
 * @param jsCode - User-provided Three.js code
 * @param rendererOpts - Optional Three.js renderer options
 * @returns Complete HTML document
 */
export function generateThreeHTML(
  jsCode: string,
  rendererOpts?: unknown
): string {
  const opts = rendererOpts as Record<string, unknown> | undefined;
  const rendererOptsStr = safeJsonForInlineScript(opts || {});

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Three.js Capture</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background: #000;
    }
    #capture-root {
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <div id="capture-root"></div>
  ${getThreeScriptTag()}
  <script>
    window.__CAPTURE_DONE__ = false;
    window.__CAPTURE_ERROR__ = null;

    function failCapture(reason) {
      const message = reason && reason.message ? reason.message : String(reason);
      console.error('Three.js capture error:', message);
      window.__CAPTURE_ERROR__ = message;
      window.__CAPTURE_DONE__ = true;
    }

    function markDone() {
      if (!window.__CAPTURE_DONE__) {
        window.__CAPTURE_DONE__ = true;
      }
    }

    function waitForThree(attempt) {
      if (typeof THREE !== 'undefined') {
        initThree();
        return;
      }
      if (attempt >= 80) {
        failCapture('THREE failed to load from CDN');
        return;
      }
      setTimeout(function() { waitForThree(attempt + 1); }, 50);
    }

    function initThree() {
      try {
        window.SIZE = Math.min(window.innerWidth, window.innerHeight);
        window.WIDTH = window.innerWidth;
        window.HEIGHT = window.innerHeight;
        window.__MOLTVOLT_SIZE__ = window.SIZE;
        window.__MOLTVOLT_RENDERER_OPTS__ = ${rendererOptsStr};
        window.__CAPTURE_RENDER_COUNT__ = 0;

        // Patch renderer creation for capture reliability:
        // - force preserveDrawingBuffer so screenshot doesn't become black
        // - count render() calls so we can wait for at least one rendered frame
        const OriginalWebGLRenderer = THREE.WebGLRenderer;
        THREE.WebGLRenderer = function(params) {
          const normalized = {
            ...(params || {}),
            preserveDrawingBuffer: true,
          };
          const renderer = new OriginalWebGLRenderer(normalized);
          const originalRender = renderer.render.bind(renderer);
          renderer.render = function(...args) {
            window.__CAPTURE_RENDER_COUNT__ = (window.__CAPTURE_RENDER_COUNT__ || 0) + 1;
            return originalRender(...args);
          };
          return renderer;
        };
        THREE.WebGLRenderer.prototype = OriginalWebGLRenderer.prototype;

        // User code execution
        ${jsCode}

        const startedAt = Date.now();
        function waitForRender() {
          const rendered = (window.__CAPTURE_RENDER_COUNT__ || 0) > 0;
          if (rendered) {
            requestAnimationFrame(function() {
              requestAnimationFrame(function() {
                markDone();
              });
            });
            return;
          }

          // If user code never calls renderer.render, don't block forever.
          if (Date.now() - startedAt > 1200) {
            markDone();
            return;
          }

          requestAnimationFrame(waitForRender);
        }

        waitForRender();
      } catch (error) {
        failCapture(error);
      }
    }

    waitForThree(0);

    setTimeout(function() {
      if (!window.__CAPTURE_DONE__) {
        failCapture('Three template timeout');
      }
    }, 7000);
  </script>
</body>
</html>`;
}

/**
 * Generate HTML for WebGL2 Shader rendering (capture mode)
 *
 * @param fragmentCode - Fragment shader code
 * @param vertexCode - Optional vertex shader code (uses default if not provided)
 * @param uniforms - Optional uniform values (time is fixed at 1.0)
 * @returns Complete HTML document
 */
export function generateShaderHTML(
  fragmentCode: string,
  vertexCode?: string | null,
  uniforms?: unknown
): string {
  const uniformsObj = uniforms as Record<string, unknown> | undefined;

  // Default vertex shader
  const defaultVertexShader = `#version 300 es
precision highp float;

in vec2 position;

void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

  const finalVertexCode = vertexCode || defaultVertexShader;
  const finalVertexCodeLiteral = safeJsonForInlineScript(finalVertexCode);
  const fragmentCodeLiteral = safeJsonForInlineScript(fragmentCode);
  const uniformsLiteral = safeJsonForInlineScript(uniformsObj || {});

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WebGL2 Shader Capture</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background: #000;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <canvas id="canvas"></canvas>
  <script>
    window.__CAPTURE_DONE__ = false;
    window.__CAPTURE_ERROR__ = null;

    function failCapture(reason) {
      const message = reason && reason.message ? reason.message : String(reason);
      console.error('WebGL2 capture error:', message);
      window.__CAPTURE_ERROR__ = message;
      window.__CAPTURE_DONE__ = true;
    }

    (function() {
      try {
        const canvas = document.getElementById('canvas');
        const gl = canvas.getContext('webgl2', {
          preserveDrawingBuffer: true,
          antialias: true,
          premultipliedAlpha: false,
          alpha: false
        });

        if (!gl) {
          failCapture('WebGL2 not supported');
          return;
        }

        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);

        // Compile shader
        function compileShader(source, type) {
          const shader = gl.createShader(type);
          if (!shader) return null;
          gl.shaderSource(shader, source);
          gl.compileShader(shader);

          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            const info = gl.getShaderInfoLog(shader) || 'unknown compile error';
            console.error('Shader compilation error:', info);
            return null;
          }
          return shader;
        }

        const vertexSource = ${finalVertexCodeLiteral};
        const fragmentSource = ${fragmentCodeLiteral};

        const vertexShader = compileShader(vertexSource, gl.VERTEX_SHADER);
        const fragmentShader = compileShader(fragmentSource, gl.FRAGMENT_SHADER);

        if (!vertexShader || !fragmentShader) {
          failCapture('Shader compilation failed');
          return;
        }

        // Link program
        const program = gl.createProgram();
        if (!program) {
          failCapture('Failed to create shader program');
          return;
        }
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          const info = gl.getProgramInfoLog(program) || 'unknown link error';
          console.error('Program link error:', info);
          failCapture('Program link failed');
          return;
        }

        gl.useProgram(program);

        // Setup full-screen quad
        const positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
          -1, -1,
           1, -1,
          -1,  1,
           1,  1
        ]), gl.STATIC_DRAW);

        const positionLocation = gl.getAttribLocation(program, 'position');
        gl.enableVertexAttribArray(positionLocation);
        gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

        // Set uniforms
        const timeLocation = gl.getUniformLocation(program, 'time');
        const resolutionLocation = gl.getUniformLocation(program, 'resolution');

        if (timeLocation) gl.uniform1f(timeLocation, 1.0);
        if (resolutionLocation) gl.uniform2f(resolutionLocation, canvas.width, canvas.height);

        // Set custom uniforms
        const uniforms = ${uniformsLiteral};
        Object.entries(uniforms).forEach(([key, value]) => {
          const location = gl.getUniformLocation(program, key);
          if (!location) return;
          if (typeof value === 'number') {
            gl.uniform1f(location, value);
          } else if (Array.isArray(value) && value.length === 2) {
            gl.uniform2f(location, value[0], value[1]);
          } else if (Array.isArray(value) && value.length === 3) {
            gl.uniform3f(location, value[0], value[1], value[2]);
          } else if (Array.isArray(value) && value.length === 4) {
            gl.uniform4f(location, value[0], value[1], value[2], value[3]);
          }
        });

        // Render single frame
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // Wait for rendering to complete
        requestAnimationFrame(() => {
          window.__CAPTURE_DONE__ = true;
        });
      } catch (error) {
        failCapture(error);
      }
    })();

    setTimeout(function() {
      if (!window.__CAPTURE_DONE__) {
        failCapture('Shader template timeout');
      }
    }, 7000);
  </script>
</body>
</html>`;
}
