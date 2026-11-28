import { expect, test } from 'vitest';
import { fitPortrait, samplePortraitPixels } from '../../src/effects/portraitPixels';

test('pixel sampling keeps RGB and transparency and shuffles deterministically', () => {
  const rgba = new Uint8ClampedArray([255, 0, 0, 255, 12, 88, 12, 0, 0, 0, 255, 128]);
  const output = samplePortraitPixels(rgba, 3, 1);
  expect(output.count).toBe(2);
  expect(output).toEqual(samplePortraitPixels(rgba, 3, 1));
  expect([...output.color]).toEqual(expect.arrayContaining([1, 0]));
  expect(output.energy.every((energy) => energy > 0 && energy < 1)).toBe(true);
  expect(output.target[0]).toBeCloseTo(-output.target[3]);
});

test('portrait fitting keeps horizontal and vertical aspect', () => {
  expect(fitPortrait(2, 8, 8)).toEqual({ width: 8, height: 4 });
  expect(fitPortrait(.5, 8, 8)).toEqual({ width: 4, height: 8 });
});
