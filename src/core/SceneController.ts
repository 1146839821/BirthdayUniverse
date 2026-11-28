import type { StoryState } from '../app/storyState';

export interface SceneFrame {
  state: StoryState;
  elapsed: number;
  dt: number;
  reduced: boolean;
}

export interface SceneController {
  readonly kind: 'webgl' | 'canvas' | 'static';
  render(frame: SceneFrame): void;
  resize(): void;
  dispose(): void;
  drag?(dx: number, dy: number): number | void;
  hold?(held: boolean): void;
  pick?(x: number, y: number): number | undefined;
  select?(index: number): void;
  suspend?(): void;
}
