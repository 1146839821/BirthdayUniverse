import { expect, test, vi } from 'vitest';
import { initialStory, storyTransition } from '../../src/app/storyState';
import { AudioManager } from '../../src/core/AudioManager';
import { QualityManager } from '../../src/core/QualityManager';
import { defaultContent } from '../../src/config/ContentConfig';

test('opening ignores duplicate advances and can be skipped or reversed', () => {
  const departing = storyTransition(initialStory, 'next', 'memories');
  expect(departing).toMatchObject({ act: 'intro', phase: 'exiting' });
  expect(storyTransition(departing, 'next', 'memories')).toBe(departing);
  const memory = storyTransition(departing, 'skip', 'memories');
  expect(memory).toMatchObject({ act: 'memories', phase: 'active' });
  expect(storyTransition(memory, 'back', 'memories')).toMatchObject({ act: 'intro', phase: 'idle' });
  expect(storyTransition(memory, 'replay', 'memories')).toMatchObject({ act: 'intro', phase: 'idle' });
});

test('device quality waits for sustained slow frames and respects overrides', () => {
  const quality = QualityManager.forDevice(false, 8192);
  for (let i = 0; i < 119; i++) expect(quality.sample(.055)).toBe(false);
  expect(quality.level).toBe('high');
  expect(quality.sample(.055)).toBe(true);
  expect(quality.level).toBe('medium');
  for (let i = 0; i < 100; i++) expect(quality.sample(.045)).toBe(false);
  expect(QualityManager.forDevice(true, 2048).level).toBe('low');
  const locked = QualityManager.forDevice(true, 2048, 'high');
  for (let i = 0; i < 240; i++) locked.sample(.060);
  expect(locked.level).toBe('high');
});

test('music begins in the gesture, rejects cleanly and can be retried', async () => {
  const play = vi.fn().mockRejectedValueOnce(new Error('Autoplay rejected')).mockResolvedValue(undefined);
  const pause = vi.fn();
  const create = () => ({ play, pause, addEventListener: vi.fn() }) as unknown as HTMLAudioElement;
  const audio = new AudioManager({ ...defaultContent.audio, bgm: 'audio/sample.mp3' }, create);
  expect(play).not.toHaveBeenCalled();
  audio.start();
  audio.start();
  expect(play).toHaveBeenCalledTimes(1);
  await Promise.resolve();
  expect(audio.state).toBe('blocked');
  audio.toggle();
  await Promise.resolve();
  expect(audio.state).toBe('playing');
  audio.toggle();
  audio.visibility(true);
  audio.visibility(false);
  expect(play).toHaveBeenCalledTimes(2);
  expect(audio.state).toBe('paused');
});
