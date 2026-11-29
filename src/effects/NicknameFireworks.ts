import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import { randomFrom } from './random';

export function nicknameFireworks(name: string) {
  if (!name || Array.from(name).length > 14) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 100;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.font = '600 66px "Songti SC", "Noto Serif CJK SC", Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff';
  context.fillText(name, 280, 52, 530);
  const { data } = context.getImageData(0, 0, 560, 100);
  const width = Math.min(530, context.measureText(name).width);
  const xScale = Math.min(4.9, Math.max(1.2, width / 58));
  const random = randomFrom(2254);
  const target: number[] = [], origin: number[] = [], sparkle: number[] = [];
  for (let y = 0; y < 100; y += 2) {
    for (let x = 0; x < 560; x += 2) {
      if (data[(y * 560 + x) * 4 + 3] < 115) continue;
      target.push((x - 280) * xScale / Math.max(1, width), (52 - y) * .016, (random() - .5) * .14);
      const angle = random() * 2 * Math.PI, reach = .55 + random() * 3.4;
      origin.push(Math.cos(angle) * reach, Math.sin(angle) * reach, (random() - .5) * 4.5);
      sparkle.push(random());
    }
  }
  if (!target.length) return null;
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(target), 3))
    .setAttribute('aOrigin', new BufferAttribute(new Float32Array(origin), 3))
    .setAttribute('aSparkle', new BufferAttribute(new Float32Array(sparkle), 1));
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
    vertexShader: `
      attribute vec3 aOrigin;
      attribute float aSparkle;
      uniform float uTime,uDpr;
      varying float vFade, vSparkle;
      void main() {
        float t = uTime - .15 * aSparkle;
        float arrive = smoothstep(0.,.89,t);
        float leave = smoothstep(1.80,2.65,t);
        vec3 p = mix(aOrigin,position,arrive) + aOrigin*leave*.25;
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = uDpr * clamp((30.+aSparkle*14.) / -eye.z, 1.8, 6.);
        vSparkle = aSparkle;
        vFade = (.44 + .56 * abs(sin(uTime*5.+aSparkle*15.))) * arrive * (1.-leave);
      }`,
    fragmentShader: `
      varying float vFade, vSparkle;
      void main() {
        float r = length(gl_PointCoord-.5)*2.;
        vec3 color = mix(vec3(.90,.28,.52),vec3(1.,.73,.42),vSparkle);
        gl_FragColor = vec4(color, exp(-r*r*3.7)*(1.-smoothstep(.74,1.,r))*vFade);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.position.set(0, 2.85, .36);
  return points;
}
