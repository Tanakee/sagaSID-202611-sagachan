import type { Mood } from './store/useSagaStore';

export const C = {
  bg: '#0a0609',
  panel: 'rgba(20, 8, 16, 0.92)',
  panelBorder: '#3a1428',
  pink: '#ff4fa3',
  pinkSoft: '#ffb3d9',
  pinkDim: '#7a2352',
  red: '#ff1f3d',
  text: '#f6e6ee',
  textDim: '#a98a9a',
  black: '#000',
};

export const MOOD_META: Record<Mood, { label: string; color: string; face: string }> = {
  normal: { label: '通常', color: C.pink, face: '(｡•ᴗ•｡)' },
  yami: { label: '病み', color: '#8a7cff', face: '( ˙-˙ )' },
  gekido: { label: '激怒', color: C.red, face: '(╬ Ò﹏Ó)' },
  dere: { label: 'デレ', color: '#ff7ac8', face: '(♡ˊ艸ˋ♡)' },
};
