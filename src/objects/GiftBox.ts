import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Group, MeshBasicMaterial,
  PlaneGeometry, PointLight, ShaderMaterial, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { coating, disposeMeshes, put } from './ritualMaterials';

function ribbon(path: Vector3[], width: number) {
  const route = new CatmullRomCurve3(path);
  const points: number[] = [];
  const indices: number[] = [];
  const sample = 38;
  for (let i = 0; i <= sample; i++) {
    const p = route.getPointAt(i / sample);
    const breadth = width * (.65 + .35 * Math.sin(Math.PI * i / sample));
    points.push(p.x, p.y, p.z - breadth, p.x, p.y, p.z + breadth);
    if (i) indices.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class GiftBox {
  readonly root = new Group();
  readonly #lid = new Group();
  readonly #light = new PointLight('#ffae72', 0, 9, 2);
  readonly #glow;

  constructor() {
    const paper = coating('#a95281', .19, .51);
    const shell = coating('#e896aa', .22, .50);
    const gold = coating('#e1a56f', .62, .31);
    const satin = coating('#f2bd8e', .38, .39);
    satin.side = DoubleSide;
    const velvet = coating('#783b68', 0, .92);
    const line = coating('#ffd7a5', .37, .40);
    const box = (w: number, h: number, d: number, r = .07) => new RoundedBoxGeometry(w, h, d, 2, r);
    put(this.root, box(2.75, .18, 2.53), paper, 0, -1.06, 0);
    const wide = box(2.74, 1.29, .15);
    const side = box(.15, 1.29, 2.31);
    for (const z of [-1.19, 1.19]) put(this.root, wide, shell, 0, -.37, z);
    for (const x of [-1.29, 1.29]) put(this.root, side, shell, x, -.37, 0);
    put(this.root, box(2.42, .1, 2.18), velvet, 0, -.92, 0);
    const belt = box(.32, 1.27, .025, .01);
    const beltSide = box(.025, 1.27, .32, .01);
    for (const z of [-1.271, 1.271]) put(this.root, belt, gold, 0, -.39, z);
    for (const x of [-1.369, 1.369]) put(this.root, beltSide, gold, x, -.39, 0);
    put(this.root, box(2.76, .045, 2.56, .02), gold, 0, -.91, 0);

    put(this.#lid, box(2.88, .29, 2.63, .09), paper, 0, 0, 0);
    put(this.#lid, box(2.90, .048, 2.68, .02), line, 0, -.095, 0);
    put(this.#lid, box(.34, .025, 2.62, .01), satin, 0, .149, 0);
    put(this.#lid, box(2.874, .025, .36, .01), satin, 0, .152, 0);
    put(this.#lid, box(.29, .19, .32, .075), satin, 0, .245, 0);
    for (const direction of [-1, 1]) {
      const pts = [[0, .27, 0], [.35, .81, .025], [.96, .83, .035], [1.0, .42, -.015], [.59, .28, -.030], [.08, .24, 0]];
      const loop = ribbon(pts.map(([x, y, z]) => new Vector3(x * direction, y, z)), .14);
      put(this.#lid, loop, satin, 0, 0, 0).rotation.y = direction * .22;
      const tail = ribbon([[0, .26, .03], [.28, .24, .11], [.59, .18, .27], [.88, .18, .44]].map(([x, y, z]) => new Vector3(x * direction, y, z)), .12);
      put(this.#lid, tail, satin, 0, 0, 0);
    }
    this.root.add(this.#lid);
    const tag = put(this.root, box(.50, .30, .025, .012), new MeshBasicMaterial({ color: '#f2d8c6' }), .36, -.21, 1.285);
    tag.rotation.z = -.13;
    put(this.root, new PlaneGeometry(.11, .11), new MeshBasicMaterial({ color: '#a55d78' }), .36, -.21, 1.307).rotation.z = Math.PI / 4;
    const glowMaterial = new ShaderMaterial({
      uniforms: { uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uPower; varying vec2 vUv; void main(){
        vec2 p = (vUv-.5) * vec2(2.,2.6);
        float g = exp(-dot(p,p)*7.);
        gl_FragColor = vec4(vec3(1.,.51,.21),g*uPower*.77);
      }`,
    });
    this.#glow = put(this.root, new PlaneGeometry(4.6, 4.5), glowMaterial, 0, .0, .21);
    this.#light.position.set(0, .5, 0);
    this.root.add(this.#light);
  }

  update(open: number, time: number) {
    this.#lid.position.set(open * .43, .40 + open * 1.6, -open * .76);
    this.#lid.rotation.set(-1.18 * open, -open * .23, -.20 * open);
    this.#glow.visible = open > .01;
    const material = this.#glow.material as ShaderMaterial;
    material.uniforms.uPower.value = open * (.67 + Math.sin(time * 1.9) * .11);
    this.#light.intensity = 15 * open;
  }

  dispose() { disposeMeshes(this.root); }
}
