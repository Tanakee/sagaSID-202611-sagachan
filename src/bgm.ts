import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import type { Mood } from './store/useSagaStore';

/** 表情ごとの BGM の音量（0 = 止める）。激怒は警報音だけにする */
const VOLUME: Record<Mood, number> = {
  normal: 0.45,
  dere: 0.55,
  yami: 0.18,
  gekido: 0,
};

let player: AudioPlayer | null = null;

function getPlayer() {
  if (!player) {
    player = createAudioPlayer(require('../assets/sounds/bgm.m4a'));
    player.loop = true;
  }
  return player;
}

/** 表情とミュート状態に合わせて BGM を再生・停止・音量調整する */
export function updateBgm(mood: Mood, muted: boolean) {
  try {
    const p = getPlayer();
    const volume = muted ? 0 : VOLUME[mood];
    if (volume === 0) {
      if (p.playing) p.pause();
      return;
    }
    p.volume = volume;
    if (!p.playing) p.play();
  } catch (e) {
    console.warn('bgm failed', e);
  }
}

export function pauseBgm() {
  try {
    player?.pause();
  } catch {}
}
