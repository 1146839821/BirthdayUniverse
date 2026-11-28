import {
  AdditiveBlending, CylinderGeometry, Group, InstancedMesh, LatheGeometry, Mesh, Object3D, PlaneGeometry,
  PointLight, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import { coating, disposeMeshes, put } from './ritualMaterials';

function tier(radius: number, height: number) {
  const edge = .085;
  const shape = [[0, 0], [radius - edge, 0], [radius - .02, .027], [radius, edge],
    [radius, height - edge], [radius - .023, height - .028], [radius - edge, height], [0, height]];
  return new LatheGeometry(shape.map(([x, y]) => new Vector2(x, y)), 64);
}

export class BirthdayCake {
  readonly root = new Group();
  readonly #flames: Mesh<PlaneGeometry, ShaderMaterial>[] = [];
  readonly #fire: ShaderMaterial;
  readonly #light = new PointLight('#ffb16e', 13, 7, 2);

  constructor(count: number) {
    const rose = coating('#b85681');
    const strawberry = coating('#dc7d9d');
    const cream = coating('#ffe3df');
    const butter = coating('#fff2cf');
    const gold = coating('#a56c49', .64, .33);
    const glaze = coating('#f295a2', .11, .36);
    const berry = coating('#9d315e', .03, .40);
    put(this.root, new CylinderGeometry(2.31, 2.18, .14, 64), gold, 0, -1.18, 0);
    put(this.root, new CylinderGeometry(1.18, 1.35, .18, 48), gold, 0, -1.38, 0);
    put(this.root, new CylinderGeometry(.35, .65, .30, 44), gold, 0, -1.26, 0);
    const levels = [
      { radius: 2.07, base: -1.1, h: .66, paint: rose },
      { radius: 1.58, base: -.45, h: .53, paint: strawberry },
      { radius: 1.13, base: .08, h: .49, paint: cream },
    ];
    const pearl = new SphereGeometry(.09, 12, 8);
    const swirl = new SphereGeometry(.20, 16, 10);
    const marker = new Object3D();
    for (const { radius, base, h, paint } of levels) {
      put(this.root, tier(radius, h), paint, 0, base, 0);
      put(this.root, tier(radius + .024, .11), cream, 0, base + h - .078, 0);
      put(this.root, new TorusGeometry(radius + .005, .020, 7, 74), gold, 0, base + .07, 0).rotation.x = Math.PI / 2;
      const beads = Math.round(radius * 26);
      const pearls = new InstancedMesh(pearl, cream, beads);
      for (let i = 0; i < beads; i++) {
        const t = i / beads * Math.PI * 2;
        marker.position.set(Math.cos(t) * radius, base + .12, Math.sin(t) * radius);
        marker.scale.setScalar(.73 + (i % 3) * .11);
        marker.updateMatrix();
        pearls.setMatrixAt(i, marker.matrix);
      }
      this.root.add(pearls);
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2 + radius * 2.4;
        const x = Math.cos(a) * (radius - .07), z = Math.sin(a) * (radius - .07);
        const drip = put(this.root, swirl, glaze, x, base + h - .062, z);
        drip.scale.set(.51, .42 + (i % 4) * .21, .51);
      }
    }
    for (let i = 0; i < 10; i++) {
      const angle = i / 10 * Math.PI * 2;
      const x = Math.cos(angle) * .97, z = Math.sin(angle) * .97;
      put(this.root, swirl, butter, x, .63, z).scale.set(1, .73, 1);
      put(this.root, pearl, berry, x, .79, z).scale.set(1.24, 1.53, 1.24);
    }
    const wax = coating('#fff3e5');
    const band = coating('#d77b9e', .13);
    const wick = coating('#381f36');
    const candleGeo = new CylinderGeometry(.049, .056, .57, 14);
    const bandGeo = new TorusGeometry(.047, .011, 5, 16);
    const wickGeo = new CylinderGeometry(.013, .012, .062, 8);
    const flameGeo = new PlaneGeometry(.74, 1.0);
    this.#fire = new ShaderMaterial({
      transparent: true, blending: AdditiveBlending, depthWrite: false, uniforms: { uStrength: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          vec2 p=(vUv-.5)*2.;
          float r=length(p*vec2(2.5,1.1));
          float halo=exp(-r*r*3.6)*.38;
          vec2 core=p*vec2(6.4,3.2);
          float intensity=exp(-dot(core,core)*1.75);
          vec3 color=vec3(1.,.36,.07)*halo + vec3(1.,.78,.43)*intensity;
          gl_FragColor=vec4(color,uStrength*(1.-smoothstep(.7,1.,length(p))));
          #include <colorspace_fragment>
        }`,
    });
    for (let i = 0; i < count; i++) {
      const angle = i / count * 2 * Math.PI;
      const layout = count > 1 ? (count > 7 ? .73 : .58) : 0;
      const x = Math.cos(angle) * layout, z = Math.sin(angle) * layout;
      put(this.root, candleGeo, wax, x, .92, z);
      put(this.root, wickGeo, wick, x, 1.22, z);
      for (let ring = 0; ring < 4; ring++) put(this.root, bandGeo, band, x, .72 + ring * .13, z).rotation.x = Math.PI / 2;
      const flame = new Mesh(flameGeo, this.#fire);
      flame.position.set(x, 1.39, z + .012);
      this.#flames.push(flame);
      this.root.add(flame);
    }
    this.#light.position.set(0, 1.72, .2);
    this.root.add(this.#light);
  }

  update(time: number, flame: number) {
    for (const [index, glow] of this.#flames.entries()) {
      glow.visible = flame > .01;
      glow.scale.setScalar(flame * (1 + Math.sin(time * 8.4 + index * 2) * .09));
    }
    this.#fire.uniforms.uStrength.value = flame;
    this.#light.intensity = flame * 13;
  }

  dispose() { disposeMeshes(this.root); }
}
