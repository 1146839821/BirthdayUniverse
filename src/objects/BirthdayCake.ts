import {
  AdditiveBlending, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh,
  LatheGeometry, Mesh, Object3D, PlaneGeometry, PointLight, ShaderMaterial, SphereGeometry,
  Vector2, Vector3,
} from 'three';
import { randomFrom } from '../effects/random';
import { candleLayout } from './candleLayout';
import type { CandlePosition } from './candleLayout';
import { addNumberCandles } from './NumberCandles';
import { addStrawberries } from './Strawberries';
import type { BerryPlacement } from './Strawberries';
import { coating, disposeMeshes, put } from './ritualMaterials';

const turn = Math.PI * 2;
const cakeRadius = 1.68;
const plateRadius = 2.68;
const cakeTop = .10;
const plateTop = -1.18;
const plateBeads = 30;
const beadAngle = (index: number) => turn * (index + .17) / plateBeads;
const dripLengths = [.43, .22, .98, .31, .64, .26, 1.04, .48, .81, .24, .51, .96, .34, .28, .67];

function lathe(profile: number[][], segments = 96) {
  return new LatheGeometry(profile.map(([radius, height]) => new Vector2(radius, height)), segments);
}

function glazeGeometry() {
  const drips = [.28, .48, .31, .56, .61, .31, .47, .58, .33, .59, .43, .56, .27];
  const segments = 416;
  const profile = [
    [.64, 0, 0], [.90, 0, 0], [.97, -.005, 0],
    [1, -.019, 0], [1.016, -.041, 0], [1.023, -.074, 0],
    [1.023, -.094, .53], [1.023, -.103, .89], [1.021, -.108, .966],
    [1.016, -.109, .994], [1.010, -.106, 1], [1.002, -.098, .99],
    [.995, -.087, .972],
  ];
  const centers = drips.map((_, index) => (index + .22 + Math.sin(index * 2.17) * .16) * turn / drips.length);
  const depths = Array.from({ length: segments }, (_, i) => {
    const angle = turn * i / segments;
    return drips.reduce((depth, amplitude, index) => {
      const wrapped = (angle - centers[index] + turn * 1.5) % turn - Math.PI;
      const mouthWidth = turn / drips.length * (.48 + (index % 3) * .015);
      const stemWidth = .27 + (index % 4) * .032;
      const along = Math.min(1, Math.abs(wrapped / mouthWidth));
      // A rounded tip joins narrow sides that flare back into the glaze near the shoulder.
      const profile = along < stemWidth
        ? .80 + .20 * Math.sqrt(1 - (along / stemWidth) ** 2)
        : .80 * (1 - ((along - stemWidth) / (1 - stemWidth)) ** .46) ** 1.5;
      return depth + amplitude * profile;
    }, .13);
  });
  const glazeTop = new Color('#ffc0d2'), glazeEdge = new Color('#d15088'), tint = new Color();
  const vertices = [0, cakeTop, 0], colors = glazeTop.toArray(), indices: number[] = [];
  for (const [row, [r, y, weight]] of profile.entries()) {
    tint.copy(glazeTop).lerp(glazeEdge, Math.min(1, Math.abs(y) * 2.8 + weight * 2));
    if (weight >= .89) tint.lerp(glazeTop, .10 + .13 * (weight - .89) / .11);
    for (let i = 0; i < segments; i++) {
      const angle = turn * i / segments;
      vertices.push(Math.cos(angle) * r * cakeRadius, cakeTop + y - depths[i] * weight, Math.sin(angle) * r * cakeRadius);
      colors.push(tint.r, tint.g, tint.b);
      const next = (i + 1) % segments;
      if (row === 0) {
        indices.push(0, 1 + next, 1 + i);
      } else {
        const a = 1 + (row - 1) * segments + i;
        const b = 1 + (row - 1) * segments + next;
        indices.push(a, b, a + segments, b, b + segments, a + segments);
      }
    }
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(vertices, 3))
    .setAttribute('color', new Float32BufferAttribute(colors, 3))
    .setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function rosetteGeometry() {
  const steps = 100, sides = 24;
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  const shadow = new Color('#dc9ba6'), cream = new Color('#fff5e2'), tint = new Color();
  for (let step = 0; step <= steps; step++) {
    const progress = step / steps;
    const angle = turn * progress * 2.74;
    const curl = angle * 4.45 + progress * 1.8;
    const petal = (.5 + .5 * Math.sin(curl)) ** 2.3;
    const radius = .026 + (.203 + .039 * petal) * (1 - progress) ** .91;
    const height = .043 + .218 * progress ** 1.35 + (.025 * petal - .012) * (1 - progress);
    const taper = Math.max(.015, Math.min(1, progress * 22, (1 - progress) * 13));
    const piping = (.081 - .030 * progress) * taper;
    for (let side = 0; side < sides; side++) {
      const section = turn * side / sides;
      const groove = (.5 + .5 * Math.cos(section * 6 - angle * .38)) ** 1.9;
      const nozzle = piping * (.65 + .45 * groove);
      const outside = radius + Math.cos(section) * nozzle;
      vertices.push(Math.cos(angle) * outside, height + Math.sin(section) * nozzle, Math.sin(angle) * outside);
      tint.copy(shadow).lerp(cream, .46 + .35 * groove + .14 * (Math.sin(section) * .5 + .5));
      colors.push(tint.r, tint.g, tint.b);
      if (step === steps) continue;
      const a = step * sides + side, b = step * sides + (side + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  indices.push(...Array.from({ length: sides - 2 }, (_, i) => [0, i + 2, i + 1]).flat());
  const last = steps * sides;
  indices.push(...Array.from({ length: sides - 2 }, (_, i) => [last, last + i + 1, last + i + 2]).flat());
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(vertices, 3))
    .setAttribute('color', new Float32BufferAttribute(colors, 3))
    .setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function platterGeometry() {
  const geometry = lathe([
    [0, plateTop - .355], [2.52, plateTop - .355], [2.583, plateTop - .335], [2.615, plateTop - .302],
    [2.637, plateTop - .263], [2.648, plateTop - .225], [2.663, plateTop - .182], [2.67, plateTop - .144],
    [2.673, plateTop - .088], [2.658, plateTop - .060], [2.57, plateTop - .044], [0, plateTop - .044],
  ], 256);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const light = new Color('#e9bad0'), dark = new Color('#925880'), tint = new Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const angle = Math.atan2(z, x);
    const crumb = Math.sin(angle * 103 + y * 117) * Math.sin(angle * 71 - y * 59)
      + .32 * Math.cos(angle * 53 + y * 139);
    const uneven = Math.hypot(x, z) < 2.55 ? 0 : crumb * .023;
    positions.setXYZ(i, x + Math.cos(angle) * uneven, y, z + Math.sin(angle) * uneven);
    tint.copy(dark).lerp(light, .58 + crumb * .24 + (y - plateTop) * .58).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function platterIcingGeometry() {
  const sectors = plateBeads * 14;
  const vertices: number[] = [], indices: number[] = [];
  const profile = [[2.668, -.236, 0], [2.677, -.269, 0], [2.674, -.307, .40],
    [2.657, -.338, .87], [2.635, -.339, 1], [2.606, -.319, .98]];
  for (const [row, [radius, y, reach]] of profile.entries()) {
    for (let i = 0; i < sectors; i++) {
      const step = i / sectors * plateBeads - .17;
      const nearest = Math.round(step);
      const center = nearest % plateBeads;
      const base = dripLengths[center % dripLengths.length];
      const bell = (.5 + .5 * Math.cos(turn * (step - nearest))) ** 2;
      const angle = i / sectors * turn;
      const r = radius + .013 * bell * reach;
      vertices.push(Math.cos(angle) * r, plateTop + y - (.046 + base * .32 * bell) * reach, Math.sin(angle) * r);
      if (row === 0) continue;
      const a = (row - 1) * sectors + i;
      const b = (row - 1) * sectors + (i + 1) % sectors;
      indices.push(a, b, a + sectors, b, b + sectors, a + sectors);
    }
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(vertices, 3)).setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function decorate(root: Group, candles: readonly CandlePosition[]) {
  const sphere = new SphereGeometry(1, 10, 8);
  const pearls = new InstancedMesh(new SphereGeometry(1, 18, 12), coating('#f8dae7', .025, .32), plateBeads);
  const drips = new InstancedMesh(lathe([
    [0, -1], [.122, -.998], [.195, -.989], [.224, -.972], [.185, -.943], [.138, -.90],
    [.111, -.83], [.103, -.71], [.124, -.55], [.178, -.41], [.288, -.28], [.53, -.154],
    [.83, -.066], [1, -.008], [.92, .034], [0, .034],
  ], 20), coating('#ef8fb0', 0, .34), pearls.count);
  const cream = coating('#ffffff', 0, .48);
  cream.vertexColors = true;
  cream.emissive.set('#f1b7bf');
  cream.emissiveIntensity = .11;
  const flowers = new InstancedMesh(rosetteGeometry(), cream, 22);
  const centers = new InstancedMesh(lathe([[0, .012], [.17, .012], [.199, .041], [.172, .097],
    [.128, .152], [.067, .205], [.017, .232], [0, .234]], 22), coating('#e9a2a9', 0, .59), flowers.count);
  const berries: BerryPlacement[] = [];
  const sugars = new InstancedMesh(sphere, coating('#ffffff', .10, .42), 182);
  const marker = new Object3D();
  const random = randomFrom(114);
  const shadows = new InstancedMesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float r = length((vUv-.5)*2.);
        gl_FragColor = vec4(.14,.045,.12,.36*exp(-4.5*r*r)*(1.-smoothstep(.68,1.,r)));
        #include <colorspace_fragment>
      }`,
  }), flowers.count + candles.length);
  for (let i = 0; i < pearls.count; i++) {
    const angle = beadAngle(i);
    const x = Math.cos(angle) * (plateRadius - .025), z = Math.sin(angle) * (plateRadius - .025);
    const size = .107 + random() * .056;
    marker.position.set(x, plateTop - .227, z);
    marker.scale.set(size * 1.14, size * .95, size * 1.09);
    marker.updateMatrix();
    pearls.setMatrixAt(i, marker.matrix);
    marker.position.set(x, plateTop - .295, z);
    marker.scale.set(size * .87, dripLengths[i % dripLengths.length] * (.90 + random() * .20), size * .86);
    marker.updateMatrix();
    drips.setMatrixAt(i, marker.matrix);
  }
  const flowerTints = ['#efb5c3', '#ffcee0', '#ffe4de', '#fff3dd'].map((color) => new Color(color));
  for (let i = 0; i < flowers.count; i++) {
    const onTop = i >= 17;
    const angle = onTop ? 3.55 + (i - 17) * .59 : turn * (i + .16) / 17;
    const radius = onTop ? 1.29 + (i === 19 ? -.61 : 0) : 1.90;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    const height = onTop ? cakeTop : plateTop;
    const size = (onTop ? .74 : 1.14) + random() * (onTop ? .25 : .26);
    marker.position.set(x, height, z);
    marker.rotation.set(onTop ? .10 : .71 * Math.sin(angle), random() * turn, onTop ? .04 : -.71 * Math.cos(angle), 'XYZ');
    marker.scale.setScalar(size);
    marker.updateMatrix();
    flowers.setMatrixAt(i, marker.matrix);
    centers.setMatrixAt(i, marker.matrix);
    berries.push(onTop
      ? { x: x + .11, y: cakeTop, z: z + .24, angle, scale: .56 + random() * .18 }
      : { x: Math.cos(angle + .044) * 2.34, y: plateTop, z: Math.sin(angle + .044) * 2.34,
        angle, scale: .60 + random() * .28 });
    flowers.setColorAt(i, flowerTints[onTop ? 3 : i % 3]);
    marker.position.y = height + .003;
    marker.rotation.set(-Math.PI / 2, 0, 0);
    marker.scale.setScalar(size * .39);
    marker.updateMatrix();
    shadows.setMatrixAt(i, marker.matrix);
  }
  for (const [index, { x, z }] of candles.entries()) {
    marker.position.set(x + .027, cakeTop + .003, z);
    marker.scale.set(.15, .11, 1);
    marker.updateMatrix();
    shadows.setMatrixAt(flowers.count + index, marker.matrix);
  }
  const sugarColors = ['#a93655', '#e26487', '#ffdca4', '#f8cb85'].map((color) => new Color(color));
  for (let i = 0; i < sugars.count; i++) {
    const angle = random() * turn;
    const onPlate = i % 3 === 0;
    const radius = onPlate ? 1.98 + random() * .49 : Math.sqrt(random()) * 1.51;
    const large = i % 7 === 0;
    const size = large ? .030 + random() * .018 : .004 + random() * .010;
    marker.position.set(Math.cos(angle) * radius, (onPlate ? plateTop : cakeTop) + size * .26, Math.sin(angle) * radius);
    marker.rotation.set(random(), random() * turn, random());
    marker.scale.set(size, size * .64, size * .87);
    marker.updateMatrix();
    sugars.setMatrixAt(i, marker.matrix);
    sugars.setColorAt(i, sugarColors[large ? i % 2 : 2 + i % 2]);
  }
  for (const [x, z] of [[-1.34, .64], [-1.19, .11], [-.92, 1.04], [.92, .92], [1.24, .46], [1.41, -.17]]) {
    berries.push({ x, y: cakeTop, z, angle: random() * turn, scale: .56 + random() * .20 });
  }
  root.add(drips, pearls, centers, flowers, sugars, shadows);
  addStrawberries(root, berries);
}

function waxGeometry() {
  const geometry = new CylinderGeometry(.046, .052, 1, 20, 46);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const angle = Math.atan2(z, x);
    const taper = Math.min(1, (.5 - Math.abs(y)) * 55);
    const ridges = 1 + .051 * Math.cos(y * turn * 13 + angle * 2) * taper;
    positions.setXYZ(i, x * ridges, y, z * ridges);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class BirthdayCake {
  readonly root = new Group();
  readonly wickPositions: Vector3[] = [];
  readonly #flames: { mesh: Mesh<PlaneGeometry, ShaderMaterial>; size: number }[] = [];
  readonly #fire: ShaderMaterial;
  readonly #light = new PointLight('#ffc478', 5.3, 5, 2);

  constructor(count: number, numberCandle: number | null) {
    const cream = coating('#fff0f6', 0, .64);
    const glaze = coating('#ffffff', .02, .21);
    glaze.vertexColors = true;
    const platter = coating('#ffffff', .02, .78);
    platter.vertexColors = true;
    put(this.root, platterGeometry(), platter, 0, 0, 0);
    put(this.root, lathe([
      [0, plateTop - .082], [2.59, plateTop - .082], [2.665, plateTop - .068],
      [2.676, plateTop - .049], [2.643, plateTop - .028], [2.56, plateTop - .025],
      [2.54, plateTop - .013], [2.52, plateTop], [0, plateTop],
    ]), coating('#ffecf0', .025, .46), 0, 0, 0);
    put(this.root, platterIcingGeometry(), coating('#ef8fb0', 0, .34), 0, 0, 0);
    put(this.root, lathe([
      [0, plateTop], [1.56, plateTop], [1.64, -1.152], [cakeRadius, -1.071], [cakeRadius, -.88],
      [1.667, -.848], [cakeRadius, -.814], [cakeRadius, -.623], [1.669, -.597], [cakeRadius, -.566],
      [cakeRadius, -.405], [1.674, -.382], [cakeRadius, -.356],
      [cakeRadius, -.11], [1.673, .009], [1.64, .055], [0, .055],
    ]), cream, 0, 0, 0);
    put(this.root, glazeGeometry(), glaze, 0, 0, 0);
    const candles = candleLayout(count);
    decorate(this.root, candles);

    const wax = coating('#e45985', .015, .42);
    const wick = coating('#5b2539', 0, .75);
    const candleGeo = waxGeometry();
    const wickGeo = new CylinderGeometry(.009, .012, .047, 8);
    const flameGeo = new PlaneGeometry(.61, .79);
    this.#fire = new ShaderMaterial({
      transparent: true, blending: AdditiveBlending, depthWrite: false, uniforms: { uStrength: { value: 1 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 eye = modelViewMatrix * vec4(0.,0.,0.,1.);
          eye.xy += position.xy * length(modelViewMatrix[0].xyz);
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          vec2 p=(vUv-.5)*2.;
          float halo=exp(-dot(p*vec2(1.51,1.20),p*vec2(1.51,1.20))*2.3)*.40;
          float y=clamp((p.y+.36)/.94,0.,1.);
          float profile=pow(sin(3.14159*y),.68)*(1.-.68*y);
          float core=(1.-smoothstep(profile*.29-.028,profile*.29+.021,abs(p.x-.08*y*y)))
            *smoothstep(-.42,-.33,p.y)*(1.-smoothstep(.48,.58,p.y));
          vec3 body=mix(vec3(1.,.44,.10),vec3(1.,.86,.37),smoothstep(-.39,.0,p.y));
          gl_FragColor=vec4(mix(vec3(1.,.40,.13),body,core),
            uStrength*max(core*.98,halo)*(1.-smoothstep(.72,1.,length(p))));
          #include <colorspace_fragment>
        }`,
    });
    const addFlame = (x: number, y: number, z: number, size = 1) => {
      this.wickPositions.push(new Vector3(x, y, z));
      const mesh = new Mesh(flameGeo, this.#fire);
      mesh.position.set(x, y + .131 * size, z);
      this.#flames.push({ mesh, size });
      this.root.add(mesh);
    };
    for (const { x, z, height } of candles) {
      const tip = cakeTop + height;
      put(this.root, candleGeo, wax, x, cakeTop + height / 2, z).scale.y = height;
      put(this.root, wickGeo, wick, x, tip + .016, z);
      addFlame(x, tip + .038, z);
    }
    if (numberCandle !== null) {
      for (const position of addNumberCandles(this.root, numberCandle, cakeTop)) {
        addFlame(position.x, position.y, position.z, .73);
      }
    }
    this.#light.position.set(0, 1.38, .2);
    this.root.add(this.#light);
  }

  update(time: number, flame: number) {
    for (const [index, { mesh: glow, size }] of this.#flames.entries()) {
      glow.visible = flame > .01;
      glow.scale.setScalar(size * flame * (1 + Math.sin(time * 8.4 + index * 2) * .085));
      glow.position.y = this.wickPositions[index].y + .131 * size * flame;
    }
    this.#fire.uniforms.uStrength.value = flame;
    this.#light.intensity = flame * 5.3;
  }

  dispose() { disposeMeshes(this.root); }
}
