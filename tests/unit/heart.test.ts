import { expect, test } from 'vitest';
import { heartOutline, heartPhotoSlots, heartPointCloud } from '../../src/effects/heartShape';

test('heart targets are deterministic, symmetric in outline and physically thick', () => {
  const points = heartPointCloud(1000);
  expect(points).toEqual(heartPointCloud(1000));
  expect(points.targets).not.toEqual(heartPointCloud(1000, 55).targets);
  expect(heartOutline(Math.PI / 2).x).toBe(1);
  expect(heartOutline(3 * Math.PI / 2).x).toBe(-1);
  const depths = points.targets.filter((_, index) => index % 3 === 2);
  expect(Math.max(...depths)).toBeGreaterThan(.6);
  expect(Math.min(...depths)).toBeLessThan(-.6);
});

test('photo frames cover both lobes and the tip without dropping a typical album', () => {
  expect(heartPhotoSlots(0)).toEqual([]);
  const slots = heartPhotoSlots(24);
  expect(slots.map(({ index }) => index)).toEqual(Array.from({ length: 24 }, (_, index) => index));
  expect(slots.some(({ x, y }) => x < -.5 && y > .6)).toBe(true);
  expect(slots.some(({ x, y }) => x > .5 && y > .6)).toBe(true);
  expect(slots.some(({ y }) => y < -.7)).toBe(true);
  expect(heartPhotoSlots(60)).toHaveLength(40);
});
