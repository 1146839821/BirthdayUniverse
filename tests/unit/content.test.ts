import { describe, expect, it } from 'vitest';
import { calendarDaysSince, defaultContent, isAssetPath, isDate, parseContent } from '../../src/config/ContentConfig';

describe('content', () => {
  it('loads neutral defaults and hides impossible dates', () => {
    expect(defaultContent.recipientName).toBe('亲爱的');
    expect(parseContent({ schemaVersion: 1, birthday: '2026-02-29' }).birthday).toBeNull();
    expect(isDate('2024-02-29')).toBe(true);
  });

  it.each(['https://example.com/x', '//host/x', '/x', '../x', 'photos/%2e%2e/a', 'photos\\a', 'a?x=1', 'javascript:abc', 'photos/a#b'])('rejects %s', (path) => {
    expect(isAssetPath(path)).toBe(false);
  });

  it('accepts local paths, applies defaults and rejects conflicting data', () => {
    expect(isAssetPath('photos/星海 01.jpg')).toBe(true);
    expect(() => parseContent({ schemaVersion: 1, heroPortraitId: 'absent' })).toThrow();
    expect(() => parseContent({ schemaVersion: 1, wish: { candleCount: 1.5 } })).toThrow();
    expect(() => parseContent({ schemaVersion: 1, timezone: 'Moon/Base' })).toThrow();
    expect(() => parseContent({ schemaVersion: 1, features: { hiddenMemoryPhotoId: 'missing' } })).toThrow();
    expect(defaultContent.features.anniversaryCounter).toBe(false);
    expect(defaultContent.features.anniversaryPuzzle).toBe(false);
  });

  it('counts calendar dates in the configured time zone', () => {
    const now = new Date('2026-11-28T16:30:00Z');
    expect(calendarDaysSince('2026-11-28', 'Asia/Shanghai', now)).toBe(1);
    expect(calendarDaysSince('2026-11-28', 'America/Los_Angeles', now)).toBe(0);
    expect(calendarDaysSince('2026-11-30', 'Asia/Shanghai', now)).toBeNull();
    expect(calendarDaysSince('2026-03-08', 'America/New_York', new Date('2026-03-09T04:15:00Z'))).toBe(1);
  });
});
