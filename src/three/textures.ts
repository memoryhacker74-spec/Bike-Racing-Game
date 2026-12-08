import * as THREE from 'three';
import { RoadConfig } from '../types/game';

export interface RoadTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createRoadTextures(
  road: RoadConfig,
  maxAnisotropy: number
): RoadTextures {
  const width = 1024;
  const height = 1024;

  // 1. Albedo Color Map
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  // Base asphalt
  ctx.fillStyle = road.asphaltTint;
  ctx.fillRect(0, 0, width, height);

  // Subtle shoulder strips on left & right (outer 12% each side)
  const shoulderPx = Math.floor(width * 0.12);
  ctx.fillStyle = road.id === 'desert' ? '#4a433b' : '#23262a';
  ctx.fillRect(0, 0, shoulderPx, height);
  ctx.fillRect(width - shoulderPx, 0, shoulderPx, height);

  // Aggregate mineral grain noise
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const grain = (rand() - 0.5) * 22;
    data[i] = Math.max(0, Math.min(255, data[i] + grain));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
  }
  ctx.putImageData(imgData, 0, 0);

  // 3 Lane centers in UV space (playable width is inner 76% -> [0.12..0.88])
  const playableWidth = width - shoulderPx * 2;
  const lanePx = playableWidth / 3;

  // Longitudinal tire wear tracks in each of the 3 lanes
  for (let lane = 0; lane < 3; lane++) {
    const laneCenter = shoulderPx + lanePx * (lane + 0.5);
    const trackOffsets = [-lanePx * 0.2, lanePx * 0.2];
    for (const offset of trackOffsets) {
      const grad = ctx.createLinearGradient(laneCenter + offset - 28, 0, laneCenter + offset + 28, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, road.asphaltWetness > 0.4 ? 'rgba(10,12,15,0.28)' : 'rgba(15,15,16,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(laneCenter + offset - 28, 0, 56, height);
    }
  }

  // Subtle tar repair seams
  ctx.strokeStyle = 'rgba(14, 15, 17, 0.55)';
  ctx.lineWidth = 2;
  for (let s = 0; s < 5; s++) {
    const startY = (s * 210 + 40) % height;
    const startX = shoulderPx + 40 + s * 130;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(startX + 18, startY + 60, startX - 14, startY + 120, startX + 8, startY + 170);
    ctx.stroke();
  }

  // Solid outer shoulder lines (amber left, crisp white right — classic expressway markings)
  ctx.fillStyle = road.id === 'desert' ? '#d9a441' : '#e5b84b';
  ctx.fillRect(shoulderPx - 6, 0, 10, height);

  ctx.fillStyle = '#e2e6ec';
  ctx.fillRect(width - shoulderPx - 4, 0, 10, height);

  // Dashed white lane dividers separating the 3 lanes
  ctx.fillStyle = 'rgba(232, 236, 242, 0.92)';
  const dashLen = 110;
  const gapLen = 146;
  const period = dashLen + gapLen; // 256 divides 1024 cleanly (4 dashes per tile)
  for (let div = 1; div <= 2; div++) {
    const xPos = shoulderPx + lanePx * div - 5;
    for (let y = 0; y < height; y += period) {
      ctx.fillRect(xPos, y + 18, 10, dashLen);
    }
  }

  // Subtle rumble strips on outer shoulder
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let y = 0; y < height; y += 32) {
    ctx.fillRect(shoulderPx - 28, y, 16, 12);
    ctx.fillRect(width - shoulderPx + 12, y, 16, 12);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  // 2. Roughness & Bump Canvas
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d')!;

  const baseRoughVal = road.asphaltWetness > 0.4 ? 115 : 215;
  rCtx.fillStyle = `rgb(${baseRoughVal},${baseRoughVal},${baseRoughVal})`;
  rCtx.fillRect(0, 0, 512, 512);

  // Smoother polished tire tracks (lower roughness = darker grayscale)
  const rShoulder = Math.floor(512 * 0.12);
  const rPlayable = 512 - rShoulder * 2;
  const rLane = rPlayable / 3;
  for (let lane = 0; lane < 3; lane++) {
    const c = rShoulder + rLane * (lane + 0.5);
    for (const off of [-rLane * 0.2, rLane * 0.2]) {
      const grad = rCtx.createLinearGradient(c + off - 18, 0, c + off + 18, 0);
      grad.addColorStop(0, `rgba(40,40,40,0)`);
      grad.addColorStop(0.5, road.asphaltWetness > 0.4 ? 'rgba(35,35,35,0.75)' : 'rgba(130,130,130,0.45)');
      grad.addColorStop(1, `rgba(40,40,40,0)`);
      rCtx.fillStyle = grad;
      rCtx.fillRect(c + off - 18, 0, 36, 512);
    }
  }

  // Fine aggregate micro-bump
  const rImg = rCtx.getImageData(0, 0, 512, 512);
  const rData = rImg.data;
  for (let i = 0; i < rData.length; i += 4) {
    const n = (rand() - 0.5) * 32;
    const v = Math.max(20, Math.min(250, rData[i] + n));
    rData[i] = v;
    rData[i + 1] = v;
    rData[i + 2] = v;
  }
  rCtx.putImageData(rImg, 0, 0);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(roughCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap };
}

export function createTerrainTexture(road: RoadConfig, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(road.terrainColor);
  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  let s = 4242;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 28;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.8));
  }
  ctx.putImageData(img, 0, 0);

  // Subtle organic patches (dry grass / sand ripples / moss)
  for (let p = 0; p < 60; p++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 36;
    ctx.fillStyle =
      road.id === 'desert'
        ? `rgba(145, 102, 62, ${0.08 + rand() * 0.1})`
        : `rgba(34, 48, 30, ${0.1 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.7, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 28);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDome(road: RoadConfig): THREE.Mesh {
  const geo = new THREE.SphereGeometry(420, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(road.skyTopColor) },
      horizonColor: { value: new THREE.Color(road.skyHorizonColor) },
      cloudIntensity: { value: road.id === 'cloudy' ? 0.55 : road.id === 'sunny' ? 0.18 : 0.08 },
      sunDir: { value: new THREE.Vector3(0.35, 0.42, -0.84).normalize() },
      sunWarmth: { value: road.id === 'cloudy' ? 0.15 : 0.65 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform float cloudIntensity;
      uniform vec3 sunDir;
      uniform float sunWarmth;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, pow(h, 0.55));

        // Soft layered atmospheric clouds
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.4;
          float c = noise(uv) * 0.6 + noise(uv * 2.3) * 0.4;
          float cloudMask = smoothstep(0.45, 0.85, c) * smoothstep(0.02, 0.25, dir.y);
          vec3 cloudCol = mix(vec3(0.86, 0.89, 0.93), vec3(0.62, 0.67, 0.73), cloudIntensity);
          col = mix(col, cloudCol, cloudMask * cloudIntensity);
        }

        // Solar glow
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += vec3(1.0, 0.93, 0.8) * pow(sunAmt, 36.0) * 0.45 * sunWarmth;
        col += vec3(1.0, 0.96, 0.88) * pow(sunAmt, 240.0) * 0.9 * sunWarmth;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}
