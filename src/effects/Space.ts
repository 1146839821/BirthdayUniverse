import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, Points, ShaderMaterial, SRGBColorSpace,
} from 'three';
import { randomFrom } from './random';

function nebula() {
  const canvas = document.createElement('canvas');
  canvas.width = 648;
  canvas.height = 448;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const rng = randomFrom(618);
  const lattice = Float32Array.from({ length: 64 * 64 }, rng);
  const smooth = (x: number) => x * x * (3 - 2 * x);
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const value = (cx: number, cy: number) => lattice[(cy & 63) * 64 + (cx & 63)];
    const k = smooth(x - ix), l = smooth(y - iy);
    const a = value(ix, iy), b = value(ix, iy + 1);
    return (a + (value(ix + 1, iy) - a) * k) * (1 - l) + (b + (value(ix + 1, iy + 1) - b) * k) * l;
  };
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  for (let py = 0; py < canvas.height; py++) {
    const y = py / canvas.height;
    for (let px = 0; px < canvas.width; px++) {
      const x = px / canvas.width;
      const warp = noise(x * 4 + 13, y * 4 + 7);
      const band = Math.exp(-Math.pow((y - .63 + (x - .5) * .30 + (warp - .5) * .29) / .22, 2));
      const f = noise(x * 7, y * 7) * .54 + noise(x * 16, y * 15 + 4) * .26 +
        noise(x * 32 + 6, y * 34) * .13 + noise(x * 64, y * 62) * .07;
      const cloud = Math.pow(f * band, 2.1) * 2.45;
      const violet = Math.exp(-((x - .75) ** 2 * 7 + (y - .24) ** 2 * 11));
      const pink = Math.exp(-((x - .28) ** 2 * 4 + (y - .55) ** 2 * 8));
      const dust = (noise(x * 29 + 4, y * 29 + 3) - .5) * 4;
      const offset = (py * canvas.width + px) * 4;
      pixels.data[offset] = 5 + cloud * (28 + pink * 34) + violet * 9 + dust;
      pixels.data[offset + 1] = 4 + cloud * (21 + pink * 3) + violet * 8 + dust;
      pixels.data[offset + 2] = 14 + cloud * 62 + violet * 20 + dust;
      pixels.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const pointVertex = `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime, uWarp, uDpr;
  varying vec3 vTint;
  varying float vLight;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * eye;
    float pulse = .79 + .21 * sin(uTime * (.55 + fract(aPhase)) + aPhase);
    vTint = color;
    vLight = pulse * (0.42 + 0.58 * smoothstep(2., 16., -eye.z));
    gl_PointSize = uDpr * clamp(aSize * 21. / max(2., -eye.z), 1.1, 8.2) * (1. + uWarp * 2.);
  }`;

const pointFragment = `
  uniform float uWarp;
  varying vec3 vTint;
  varying float vLight;
  void main() {
    vec2 p = gl_PointCoord - .5;
    vec2 center = gl_FragCoord.xy;
    vec2 direction = normalize(center - uCenter + vec2(.001));
    vec2 q = vec2(dot(p, direction), dot(p, vec2(direction.y,-direction.x)));
    q.y *= 1. + 9. * uWarp;
    float r = length(q) * 2.;
    float a = exp(-r*r*9.) * (1. - smoothstep(.64, 1., length(p)*2.));
    gl_FragColor = vec4(vTint, a * vLight);
    #include <colorspace_fragment>
  }`;

function starCloud(count: number, seed: number, disk: boolean) {
  const rng = randomFrom(seed);
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const amber = new Color('#ffe5b8'), pink = new Color('#ef9aca'), white = new Color('#e5ddff');
  for (let i = 0; i < count; i++) {
    const offset = i * 3;
    if (disk) {
      const r = Math.pow(rng(), .55) * 6.8;
      const theta = r * .72 + (i % 3) * 2.094 + (rng() - .5) * (1.5 + r * .12);
      position[offset] = Math.cos(theta) * r;
      position[offset + 1] = Math.sin(theta) * r * .27 + (rng() - .5) * .65;
      position[offset + 2] = Math.sin(theta) * r * .67 + (rng() - .5) * 1.6;
    } else {
      position[offset] = (rng() - .5) * 170;
      position[offset + 1] = (rng() - .5) * 106;
      position[offset + 2] = rng() * 99 - 86;
    }
    (i % 7 === 0 ? amber : i % 3 === 0 ? pink : white).toArray(color, offset);
    sizes[i] = (disk ? .6 : 1.3) + rng() ** 2.4 * (disk ? 1.5 : 5);
    phases[i] = rng() * 25;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new BufferAttribute(phases, 1));
  const material = new ShaderMaterial({
    vertexColors: true,
    vertexShader: pointVertex,
    fragmentShader: `uniform vec2 uCenter;\n${pointFragment}`,
    uniforms: { uTime: { value: 0 }, uWarp: { value: 0 }, uDpr: { value: 1 }, uCenter: { value: [0, 0] } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function createSpace() {
  const texture = nebula();
  const backdrop = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({
    map: texture, color: texture ? 0xffffff : 0x0b081c, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  backdrop.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', 'gl_Position = vec4(position.xy, .999, 1.);');
  };
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;

  const stars = starCloud(3300, 137, false);
  const galaxy = starCloud(1600, 241, true);
  const beacon = new Mesh(new PlaneGeometry(9, 9), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `varying vec2 vUV; void main() { vUV = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 vUV;
      void main() {
        vec2 p = (vUV - .5) * 2.;
        float r = length(p);
        float core = exp(-r*r*1520.);
        float halo = exp(-r*r*21.) * .20 + exp(-r*r*94.) * .33;
        float rays = (exp(-abs(p.x)*145.-abs(p.y)*9.) + exp(-abs(p.y)*155.-abs(p.x)*8.)) * .75;
        vec3 light = vec3(1., .41, .58) * halo + vec3(1., .68, .43) * rays + vec3(1., .91, .73) * core;
        gl_FragColor = vec4(light, 1. - smoothstep(.1, 1., r));
        #include <colorspace_fragment>
      }`,
  }));
  const origin = new Group();
  origin.position.z = -2;
  origin.add(galaxy, beacon);
  galaxy.rotation.z = -.32;
  return { backdrop, stars, galaxy, origin, beacon, texture };
}
