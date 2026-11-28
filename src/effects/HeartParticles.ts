import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import { heartPointCloud } from './heartShape';

export function createHeartParticles(count: number) {
  const cloud = heartPointCloud(count);
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(cloud.targets, 3))
    .setAttribute('aStart', new BufferAttribute(cloud.starts, 3))
    .setAttribute('aWarmth', new BufferAttribute(cloud.warmth, 1))
    .setAttribute('aPhase', new BufferAttribute(cloud.phases, 1));
  const material = new ShaderMaterial({
    uniforms: { uProgress: { value: 0 }, uTime: { value: 0 }, uDpr: { value: 1 }, uStrength: { value: 1 } },
    vertexShader: `
      attribute vec3 aStart;
      attribute float aWarmth, aPhase;
      uniform float uProgress, uTime, uDpr, uStrength;
      varying float vWarmth, vAlpha;
      void main() {
        float k = smoothstep(0., 1., clamp(uProgress * 1.17 - fract(aPhase)*.17, 0., 1.));
        float angle = (1. - k) * (2.2 + .6*sin(aPhase));
        mat2 spin = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
        vec3 source = vec3(spin * aStart.xy, aStart.z);
        vec3 point = mix(source, position, k);
        point *= 1. + .018 * sin(uTime * 1.65);
        vec4 eye = modelViewMatrix * vec4(point, 1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = uDpr * clamp((12. + aWarmth*aWarmth*42.) / -eye.z, 1.5, 6.);
        vAlpha = (.19 + .52 * aWarmth) * (.79 + .21 * sin(aPhase + uTime)) * uStrength;
        vWarmth = aWarmth;
      }`,
    fragmentShader: `
      varying float vWarmth, vAlpha;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        float alpha = exp(-d*d*3.8) * (1.-smoothstep(.70,1.,d));
        vec3 pink = mix(vec3(.72,.085,.28),vec3(1.,.32,.46), smoothstep(.22,.83,vWarmth));
        vec3 light = mix(pink, vec3(1.,.72,.47), smoothstep(.87,1.,vWarmth));
        gl_FragColor = vec4(light, alpha * vAlpha);
        #include <colorspace_fragment>
      }`,
    depthWrite: false, transparent: true, blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
