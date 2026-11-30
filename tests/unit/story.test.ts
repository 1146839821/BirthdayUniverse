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
  const low = QualityManager.forDevice(true, 2048);
  for (let i = 0; i < 119; i++) low.sample(.075);
  low.resetSample();
  low.sample(.075);
  expect(low.exhausted).toBe(false);
  for (let i = 0; i < 119; i++) low.sample(.075);
  expect(low.exhausted).toBe(true);
});

test('music can start automatically, rejects cleanly and can be retried', async () => {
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

test('wish and gift transitions are idempotent, skip preserves outcomes and replay resets', () => {
  const wish = { ...initialStory, act: 'wish', phase: 'active' } as const;
  const blowing = storyTransition(wish, 'next', 'letter');
  expect(blowing.wish).toBe('extinguishing');
  expect(storyTransition(blowing, 'next', 'letter')).toBe(blowing);
  const sparks = storyTransition(blowing, 'blow-done', 'letter');
  expect(sparks.wish).toBe('fireworks');
  const done = storyTransition(sparks, 'skip', 'letter');
  expect(done.wish).toBe('celebrated');
  const gift = storyTransition(done, 'next', 'letter');
  expect(gift.act).toBe('letter');
  const opening = storyTransition(gift, 'next', 'letter');
  expect(opening.letter).toBe('opening');
  expect(storyTransition(opening, 'next', 'letter')).toBe(opening);
  const open = storyTransition(opening, 'open-done', 'letter');
  expect(open.letter).toBe('open');
  expect(storyTransition(open, 'memories', 'letter')).toMatchObject({ act: 'memories', wish: 'celebrated', letter: 'open' });
  expect(storyTransition(open, 'replay', 'letter')).toMatchObject({ act: 'intro', wish: 'lit', letter: 'sealed' });
});

test('voice ducks and restores music and cancels pending playback', async () => {
  const create = () => ({ play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), currentTime: 1, addEventListener: vi.fn() }) as unknown as HTMLAudioElement;
  const audio = new AudioManager({ ...defaultContent.audio, bgm: 'audio/music.mp3', voice: 'audio/voice.mp3' }, create);
  audio.start();
  audio.toggleVoice();
  await Promise.resolve();
  expect(audio.voiceState).toBe('playing');
  audio.update(1);
  expect(audio.bgm?.volume).toBeCloseTo(defaultContent.audio.bgmVolume * .24);
  audio.pauseVoice(true);
  audio.update(1);
  expect(audio.voice?.currentTime).toBe(0);
  expect(audio.bgm?.volume).toBeCloseTo(defaultContent.audio.bgmVolume);
  audio.toggleVoice();
  audio.toggleVoice();
  await Promise.resolve();
  expect(audio.voiceState).toBe('paused');
});
