export const acts = ['intro', 'memories', 'heart', 'portrait', 'wish', 'letter'] as const;
export type Act = typeof acts[number];
export type Phase = 'idle' | 'loading' | 'entering' | 'active' | 'interacting' | 'exiting' | 'completed' | 'error';
export interface StoryState {
  readonly act: Act;
  readonly phase: Phase;
  readonly revision: number;
}

export type StoryAction = 'next' | 'skip' | 'back' | 'replay' | 'arrive';

export const initialStory: StoryState = { act: 'intro', phase: 'idle', revision: 0 };

export function storyTransition(state: StoryState, action: StoryAction, lastAct: Act): StoryState {
  const index = acts.indexOf(state.act);
  const move = (act: Act, phase: Phase): StoryState => ({ act, phase, revision: state.revision + 1 });
  if (action === 'replay') return move('intro', 'idle');
  if (state.phase === 'exiting') {
    if (action === 'arrive' || action === 'skip') return move(acts[index + 1], 'active');
    if (action === 'back') return move(state.act, 'idle');
    return state;
  }
  if (action === 'back' && index > 0) return move(acts[index - 1], index === 1 ? 'idle' : 'active');
  if (index >= acts.indexOf(lastAct) || (action !== 'next' && action !== 'skip')) return state;
  if (state.act === 'intro' && action === 'next') return move('intro', 'exiting');
  return move(acts[index + 1], 'active');
}
