import { expect, test } from 'vitest';
import { heartOutline, heartPointCloud } from '../../src/effects/heartShape';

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
