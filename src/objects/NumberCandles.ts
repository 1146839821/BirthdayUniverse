import { CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, Shape, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { coating, put } from './ritualMaterials';
import { numberCandleColors } from './candleLayout';

type Stroke = readonly (readonly [number, number])[];

const glyphs: readonly (readonly Stroke[])[] = [
  [[[5, 0], [1.4, 1.5], [0, 7.5], [1.4, 13.5], [5, 15], [8.6, 13.5], [10, 7.5], [8.6, 1.5], [5, 0]]],
  [[[2, 11.7], [6.3, 15], [6.3, .3]], [[2.4, 0], [9, 0]]],
  [[[.6, 11.9], [2.5, 14.4], [6.2, 14.8], [9.2, 12.9], [9.5, 10.2], [7.7, 7.6], [3.5, 4.5], [.6, 1.2], [1.7, .3], [10, .3]]],
  [[[.9, 13.3], [4.5, 15], [8.3, 14], [9.3, 11], [7.1, 8.3], [4.1, 7.8], [7.3, 7.3], [9.6, 5.1], [9.2, 2.3], [5.8, .3], [1, 1.1]]],
  [[[8, 0], [8, 15], [.2, 5], [10, 5]]],
  [[[9.3, 14.6], [2, 14.6], [1.6, 8.1], [5.3, 9], [8.8, 7.5], [10, 4.4], [8.4, 1.4], [4.8, .1], [1, 1.5]]],
  [[[8.7, 14.4], [5.1, 14.6], [1.6, 11.2], [.4, 5.9], [1.8, 1.3], [5.2, .2], [8.7, 1.8], [9.6, 5.3], [7.3, 8.2], [3.3, 8.4], [.8, 6.6]]],
  [[[.1, 14.7], [8.6, 14.7], [9.1, 13.7], [6.8, 10.1], [4.9, 5.1], [4.1, .2]]],
  [[[5, 7.8], [1.2, 10.4], [2.2, 13.9], [5, 15], [8.5, 13.9], [9.1, 10.5], [5, 7.8], [1, 5.4], [1.3, 2], [5, 0], [8.8, 1.7], [9.4, 5], [5, 7.8]]],
  [[[9, 8.4], [6.7, 6.7], [2.7, 7], [.5, 9.6], [1.3, 13.2], [4.8, 14.9], [8.2, 13.3], [9.5, 9.6], [8.5, 4.1], [5.6, .4], [1.9, .4]]],
];

function moldedNumber(digit: number) {
  const shape = new Shape();
  if (digit === 2) {
    shape.moveTo(-.21, .45);
    shape.bezierCurveTo(-.21, .58, -.12, .66, .011, .66);
    shape.bezierCurveTo(.14, .66, .224, .585, .224, .469);
    shape.bezierCurveTo(.224, .362, .153, .299, .058, .218);
    shape.lineTo(-.067, .112);
    shape.lineTo(.184, .112);
    shape.quadraticCurveTo(.227, .112, .227, .071);
    shape.lineTo(.227, .043);
    shape.quadraticCurveTo(.227, .009, .19, .009);
    shape.lineTo(-.177, .009);
    shape.quadraticCurveTo(-.219, .009, -.219, .051);
    shape.lineTo(-.219, .095);
    shape.quadraticCurveTo(-.219, .121, -.186, .157);
    shape.lineTo(-.016, .303);
    shape.bezierCurveTo(.068, .373, .101, .407, .101, .462);
    shape.bezierCurveTo(.101, .52, .066, .551, .009, .551);
    shape.quadraticCurveTo(-.067, .551, -.088, .48);
    shape.quadraticCurveTo(-.096, .455, -.128, .454);
    shape.closePath();
    return shape;
  }
  if (digit !== 7) return undefined;
  shape.moveTo(-.204, .648);
  shape.lineTo(.192, .648);
  shape.quadraticCurveTo(.225, .648, .225, .617);
  shape.lineTo(.225, .57);
  shape.quadraticCurveTo(.224, .545, .207, .518);
  shape.quadraticCurveTo(.053, .293, .013, .035);
  shape.quadraticCurveTo(.008, .011, -.021, .011);
  shape.lineTo(-.082, .011);
  shape.quadraticCurveTo(-.114, .011, -.108, .045);
  shape.quadraticCurveTo(-.069, .3, .093, .543);
  shape.lineTo(-.203, .543);
  shape.quadraticCurveTo(-.229, .543, -.229, .57);
  shape.lineTo(-.229, .626);
  shape.quadraticCurveTo(-.229, .648, -.204, .648);
  shape.closePath();
  return shape;
}

export function addNumberCandles(root: Group, number: number, surface: number) {
  const digits = String(number).split('').map(Number);
  const wick = coating('#5b2539', 0, .75);
  const cap = new SphereGeometry(.062, 16, 10);
  const pin = new CylinderGeometry(.025, .027, .13, 10);
  const wickGeometry = new CylinderGeometry(.010, .012, .045, 8);
  const flameBases: Vector3[] = [];
  const front = 1.10, bottom = surface + .12;
  const scale = .043;
  for (const [index, digit] of digits.entries()) {
    const center = (index - (digits.length - 1) / 2) * .62;
    const left = center - .215;
    const wax = coating(numberCandleColors[index % numberCandleColors.length], 0, .37);
    wax.emissive.copy(wax.color);
    wax.emissiveIntensity = .45;
    const mold = moldedNumber(digit);
    if (mold) {
      const cream = coating('#fff2de', 0, .45);
      cream.emissive.copy(cream.color);
      cream.emissiveIntensity = .35;
      const backing = new ExtrudeGeometry(mold, {
        depth: .10, bevelThickness: .031, bevelSize: .040, bevelOffset: .012,
        bevelSegments: 5, curveSegments: 20,
      });
      const face = new ExtrudeGeometry(mold, {
        depth: .061, bevelThickness: .021, bevelSize: .022,
        bevelSegments: 5, curveSegments: 20,
      });
      put(root, backing, cream, center, bottom, front - .10);
      put(root, face, wax, center, bottom, front + .022);
      const offset = digit === 2 ? .01 : .067;
      const wickHeight = bottom + (digit === 2 ? .66 : .648) + .029;
      put(root, pin, cream, center + (digit === 2 ? -.11 : -.046), surface + .047, front);
      put(root, wickGeometry, wick, center + offset, wickHeight + .017, front + .044);
      flameBases.push(new Vector3(center + offset, wickHeight + .036, front + .044));
      continue;
    }
    const strokes = glyphs[digit];
    let highest = new Vector3();
    let lowest = new Vector3(left, Infinity, front);
    for (const stroke of strokes) {
      const points = stroke.map(([x, y]) => new Vector3(left + x * scale, bottom + y * scale, front));
      const curve = new CatmullRomCurve3(points);
      put(root, new TubeGeometry(curve, 48, .062, 14, false), wax, 0, 0, 0);
      for (const point of [points[0], points[points.length - 1]]) put(root, cap, wax, point.x, point.y, point.z);
      for (const point of curve.getPoints(48)) {
        if (point.y > highest.y) highest = point;
        if (point.y < lowest.y) lowest = point;
      }
    }
    put(root, pin, wax, lowest.x, surface + .04, front);
    put(root, wickGeometry, wick, highest.x, highest.y + .073, front);
    flameBases.push(new Vector3(highest.x, highest.y + .092, front));
  }
  return flameBases;
}
