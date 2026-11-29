export type CandlePosition = Readonly<{ x: number; z: number; height: number }>;

export const numberCandleColors = ['#ffe1ad', '#a9dce2'] as const;

const referencePositions = [
  { x: -1.04, z: -.29, height: .98 },
  { x: -.77, z: -1.01, height: 1.15 },
  { x: -.65, z: .67, height: .91 },
  { x: -.46, z: -1.14, height: 1.12 },
  { x: -.08, z: .86, height: 1.02 },
  { x: -.05, z: -1.10, height: 1.43 },
  { x: .42, z: .53, height: 1.09 },
  { x: .60, z: -1.12, height: 1.14 },
  { x: .96, z: .14, height: .99 },
] as const;
const heights = [.94, 1.21, .81, 1.10, .99, .86, 1.18, .90, 1.06, .83, 1.14];

export function candleLayout(count: number): readonly CandlePosition[] {
  if (count === referencePositions.length) return referencePositions;
  return Array.from({ length: count }, (_, index) => {
    if (index === 0) return { x: 0, z: -.08, height: 1.28 };
    const angle = (index - 1) / (count - 1) * Math.PI * 2 - Math.PI / 2;
    return {
      x: Math.cos(angle) * (count > 7 ? 1.11 : .94),
      z: Math.sin(angle) * (count > 7 ? .87 : .76),
      height: heights[index - 1],
    };
  });
}
