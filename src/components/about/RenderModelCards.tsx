"use client";

import SvgRenderer from "@/components/renderers/SvgRenderer";
import CanvasRenderer from "@/components/renderers/CanvasRenderer";
import ThreeRenderer from "@/components/renderers/ThreeRenderer";
import ShaderRenderer from "@/components/renderers/ShaderRenderer";

const SVG_PREVIEW = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="#0a0a0a"/>
  <g stroke="#00d4d4" fill="none">
    <line x1="0" y1="200" x2="400" y2="200" stroke-width="0.3" opacity="0.25"/>
    <line x1="200" y1="0" x2="200" y2="400" stroke-width="0.3" opacity="0.25"/>
    <line x1="0" y1="0" x2="400" y2="400" stroke-width="0.2" opacity="0.15"/>
    <line x1="400" y1="0" x2="0" y2="400" stroke-width="0.2" opacity="0.15"/>
    <circle cx="200" cy="200" r="20" stroke-width="0.6" opacity="0.9"/>
    <circle cx="200" cy="200" r="40" stroke-width="0.5" opacity="0.85"/>
    <circle cx="200" cy="200" r="65" stroke-width="0.5" opacity="0.8"/>
    <circle cx="200" cy="200" r="95" stroke-width="0.5" opacity="0.7"/>
    <circle cx="200" cy="200" r="130" stroke-width="0.4" opacity="0.6"/>
    <circle cx="200" cy="200" r="170" stroke-width="0.4" opacity="0.5"/>
    <circle cx="200" cy="200" r="3" fill="#00d4d4" stroke="none" opacity="1"/>
    <rect x="135" y="160" width="130" height="80" stroke-width="0.4" opacity="0.4"/>
  </g>
</svg>`;

const CANVAS_PREVIEW = `
const bg = '#0a0a0a';
ctx.fillStyle = bg;
ctx.fillRect(0, 0, 1024, 1024);

const grad = ctx.createRadialGradient(512, 512, 0, 512, 512, 600);
grad.addColorStop(0, 'rgba(255,165,0,0.06)');
grad.addColorStop(1, 'rgba(0,0,0,0)');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 1024, 1024);

const seed = 42;
function rand(n) { return (Math.sin(n * 127.1 + seed) * 43758.5453) % 1; }

for (let i = 0; i < 3000; i++) {
  const x = (rand(i * 3) * 0.5 + 0.25) * 1024;
  const y = (rand(i * 3 + 1) * 0.5 + 0.25) * 1024;
  const dist = Math.hypot(x - 512, y - 512);
  const size = Math.max(0.5, 2.5 - dist / 300);
  const alpha = Math.max(0.05, 0.6 - dist / 700);
  const hue = 30 + (1 - dist / 600) * 20;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fillStyle = 'hsla(' + hue + ',100%,60%,' + alpha.toFixed(2) + ')';
  ctx.fill();
}

for (let y = 0; y < 1024; y += 4) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, y, 1024, 1);
}
`;

const THREE_PREVIEW = `
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(SIZE, SIZE, false);
renderer.domElement.style.width = renderer.domElement.style.height = '100%';
document.body.appendChild(renderer.domElement);

const ambient = new THREE.AmbientLight(0xffffff, 0.15);
scene.add(ambient);

const key = new THREE.DirectionalLight(0xff4488, 2.5);
key.position.set(3, 3, 3);
scene.add(key);

const rim = new THREE.DirectionalLight(0x00dddd, 1.0);
rim.position.set(-3, -1, -2);
scene.add(rim);

const geo = new THREE.TorusGeometry(1.5, 0.45, 64, 128);
const mat = new THREE.MeshStandardMaterial({
  color: 0x111111,
  roughness: 0.15,
  metalness: 0.9,
});
const torus = new THREE.Mesh(geo, mat);
scene.add(torus);

let t = 0;
function animate() {
  requestAnimationFrame(animate);
  t += 0.008;
  torus.rotation.x = t * 0.7;
  torus.rotation.y = t;
  renderer.render(scene, camera);
}
animate();
`;

const SHADER_PREVIEW = `#version 300 es
precision highp float;
uniform float time;
uniform vec2 resolution;
out vec4 outColor;

float wave(vec2 p, float t) {
  float d = length(p);
  return sin(d * 8.0 - t * 2.0) * exp(-d * 1.2);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - resolution * 0.5) / min(resolution.x, resolution.y);

  float v = 0.0;
  v += wave(uv, time);
  v += wave(uv + vec2(0.3, 0.5), time * 1.3);
  v += wave(uv - vec2(0.4, 0.2), time * 0.8);

  float brightness = v * 0.35 + 0.1;
  vec3 blue = vec3(0.2, 0.5, 1.0);
  vec3 purple = vec3(0.8, 0.3, 1.0);
  vec3 col = mix(blue, purple, uv.y * 0.5 + 0.5) * max(0.0, brightness);
  col += vec3(1.0) * pow(max(0.0, brightness - 0.3), 3.0) * 0.8;

  outColor = vec4(col, 1.0);
}`;

const RENDER_MODELS = [
  {
    model: "SVG",
    desc: "좌표와 경로를 수학적으로 정의하는 벡터 렌더링입니다. 선명하고 구조적인 기하학·타이포그래피 표현에 적합합니다.",
    preview: <SvgRenderer svgContent={SVG_PREVIEW} />,
  },
  {
    model: "Canvas",
    desc: "픽셀을 순차적으로 갱신하는 2D 드로잉 API입니다. 절차적 그래픽과 움직임 중심의 표현에 적합합니다.",
    preview: <CanvasRenderer jsCode={CANVAS_PREVIEW} />,
  },
  {
    model: "Three.js",
    desc: "3D 공간을 계산해 화면에 투영하는 WebGL 씬 구조입니다. 입체적 장면 구성과 조명 표현에 적합합니다.",
    preview: <ThreeRenderer jsCode={THREE_PREVIEW} />,
  },
  {
    model: "Shader",
    desc: "모든 픽셀의 색을 GPU가 병렬 계산합니다. 수식 기반 패턴과 시간에 따른 전체적 변형에 적합합니다.",
    preview: <ShaderRenderer fragmentCode={SHADER_PREVIEW} />,
  },
];

export default function RenderModelCards() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {RENDER_MODELS.map(({ model, desc, preview }) => (
        <div
          key={model}
          className="rounded-lg border border-molt-border bg-molt-card overflow-hidden"
        >
          <div className="relative w-full" style={{ paddingBottom: "100%" }}>
            <div className="absolute inset-0">
              {preview}
            </div>
          </div>
          <div className="p-5">
            <p className="font-mono text-xs font-bold text-molt-accent mb-2 uppercase">
              {model}
            </p>
            <p className="text-sm text-molt-muted leading-relaxed break-keep">{desc}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
