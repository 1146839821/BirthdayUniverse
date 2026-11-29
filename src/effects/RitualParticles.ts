import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';
import type { Vector3 } from 'three';
import { randomFrom } from './random';

const palette = ['#ffd7ad', '#f084c0', '#cfc4ff', '#f9ab84', '#addef0'].map((color) => new Color(color));

export function ritualParticles(count: number, effect: 'fireworks' | 'gift' | { smokeFrom: readonly Vector3[] }) {
  const mode = typeof effect === 'string' ? effect : 'smoke';
  const random = randomFrom(mode === 'fireworks' ? 760 : 458);
  const starts = new Float32Array(count * 3), velocity = new Float32Array(count * 3), color = new Float32Array(count * 3), delay = new Float32Array(count);
  const burst = [[-3.4, 1.9, -1.7], [2.9, 2.0, -1], [-1.8, 3.35, -3], [2.0, 3.0, -2], [0, 2.65, -2.8]];
  for (let i = 0; i < count; i++) {
    const group = i % burst.length;
    const angle = random() * Math.PI * 2, vertical = random() * 2 - 1;
    const radial = Math.sqrt(1 - vertical * vertical);
    const power = .70 + random() ** .48 * 1.8;
    const spark = Math.cos(angle) * radial * power;
    if (mode === 'fireworks') {
      starts.set(burst[group], i * 3);
      velocity.set([spark, Math.sin(angle) * radial * power, vertical * power], i * 3);
      delay[i] = group * .64 + random() * .16;
    } else if (mode === 'gift') {
      starts.set([(random() - .5) * 1.8, .22, (random() - .5) * 1.8], i * 3);
      velocity.set([spark * .64, 1.3 + random() * 2.8, vertical * 1.55], i * 3);
      delay[i] = .12 + random() * 1.35;
    } else if (typeof effect !== 'string') {
      effect.smokeFrom[i % effect.smokeFrom.length].toArray(starts, i * 3);
      velocity.set([spark * .14, .18 + random() * .8, vertical * .23], i * 3);
      delay[i] = .23 + random() * .5;
    }
    (mode === 'smoke' ? palette[2] : palette[(group + Number(random() < .15)) % palette.length]).toArray(color, i * 3);
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(starts, 3))
    .setAttribute('aVelocity', new BufferAttribute(velocity, 3))
    .setAttribute('aDelay', new BufferAttribute(delay, 1))
    .setAttribute('color', new BufferAttribute(color, 3));
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uScale: { value: 1 }, uFall: { value: mode === 'smoke' ? 0 : .53 }, uSize: { value: mode === 'smoke' ? 120 : 55 } },
    vertexColors: true,
    vertexShader: `
      attribute vec3 aVelocity;
      attribute float aDelay;
      uniform float uTime, uDpr, uScale, uFall, uSize;
      varying vec3 vColor;
      varying float vFade;
      void main() {
        float t = uTime - aDelay;
        float live = max(0.,t);
        vec3 p = position + aVelocity * min(live, 2.8);
        p.x = p.x * uScale;
        p.y -= uFall * live * live;
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        vColor = color;
        vFade = step(0.,t) * (1. - smoothstep(.36,2.48,live)) * (.42 + .58 * abs(sin(t*12.+aDelay*70.)));
        gl_PointSize = uDpr * clamp(uSize / -eye.z, .7, 10.);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      varying float vFade;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        gl_FragColor = vec4(vColor, exp(-4.7*r*r) * (1.-smoothstep(.7,1.,r)) * vFade);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function disposeParticles(points: ReturnType<typeof ritualParticles>) {
  points.geometry.dispose();
  points.material.dispose();
}
