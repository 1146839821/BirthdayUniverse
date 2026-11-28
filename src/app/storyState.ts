export const acts = ['intro', 'memories', 'heart', 'portrait', 'wish', 'letter'] as const;
export type Act = typeof acts[number];
export type Phase = 'idle' | 'loading' | 'entering' | 'active' | 'interacting' | 'exiting' | 'completed' | 'error';
export type WishState = 'lit' | 'extinguishing' | 'fireworks' | 'celebrated';
export type LetterState = 'sealed' | 'opening' | 'open';
export interface StoryState {
  readonly act: Act;
  readonly phase: Phase;
  readonly revision: number;
  readonly wish: WishState;
  readonly letter: LetterState;
}

export type StoryAction = 'next' | 'skip' | 'back' | 'replay' | 'arrive' | 'blow-done' | 'fireworks-done' | 'open-done' | 'memories' | 'photo-open' | 'photo-close';

export const initialStory: StoryState = { act: 'intro', phase: 'idle', revision: 0, wish: 'lit', letter: 'sealed' };

export function storyTransition(state: StoryState, action: StoryAction, lastAct: Act): StoryState {
  const index = acts.indexOf(state.act);
  const move = (act: Act, phase: Phase = 'active'): StoryState => ({ ...state, act, phase, revision: state.revision + 1 });
  if (action === 'replay') return { ...initialStory, revision: state.revision + 1 };
  if (state.act === 'memories' && action === 'photo-open' && state.phase === 'active') return move('memories', 'interacting');
  if (state.act === 'memories' && action === 'photo-close' && state.phase === 'interacting') return move('memories');
  if (action === 'memories' && state.act === 'letter' && state.letter === 'open') return move('memories');
  if (state.act === 'wish') {
    if (state.wish === 'lit' && action === 'next') return { ...move('wish', 'interacting'), wish: 'extinguishing' };
    if (state.wish === 'extinguishing' && action === 'blow-done') return { ...move('wish', 'interacting'), wish: 'fireworks' };
    if ((state.wish === 'fireworks' && action === 'fireworks-done') || (action === 'skip' && state.wish !== 'lit' && state.wish !== 'celebrated')) {
      return { ...move('wish', 'completed'), wish: 'celebrated' };
    }
    if (state.wish !== 'lit' && state.wish !== 'celebrated') {
      return action === 'back' ? { ...move('portrait'), wish: 'celebrated' } : state;
    }
  }
  if (state.act === 'letter') {
    if (state.letter === 'sealed' && action === 'next') return { ...move('letter', 'interacting'), letter: 'opening' };
    if (state.letter === 'opening' && (action === 'open-done' || action === 'skip')) {
      return { ...move('letter', 'completed'), letter: 'open' };
    }
    if (state.letter === 'opening' && action === 'back') return { ...move('wish'), letter: 'open' };
  }
  if (state.phase === 'exiting') {
    if (action === 'arrive' || action === 'skip') return move(acts[index + 1], 'active');
    if (action === 'back') return move(state.act, 'idle');
    return state;
  }
  if (action === 'back' && index > 0) return move(acts[index - 1], index === 1 ? 'idle' : 'active');
  if (index >= acts.indexOf(lastAct) || (action !== 'next' && action !== 'skip')) return state;
  if (state.act === 'wish' && state.wish !== 'celebrated') return state;
  if (state.act === 'intro' && action === 'next') return move('intro', 'exiting');
  return move(acts[index + 1], 'active');
}
