import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LngLat, Zone } from '../geo/types';

/** 佐賀ちゃんの表情ステート */
export type Mood = 'normal' | 'yami' | 'gekido' | 'dere';

export type Checkin = {
  spotId: string;
  at: number;
  /** そのとき佐賀ちゃんが言ったセリフ（アルバムに残す） */
  line?: string;
  /** 拗ねていたのを許してもらったチェックイン */
  makeup?: boolean;
  /** 引き留められて来たチェックイン */
  invited?: boolean;
};

/** 引き留め：病みになったときに佐賀ちゃんが誘った思い出の場所 */
export type Invite = { spotId: string; at: number };

/** 福岡に入っていた記録。until が null なら今も福岡にいる */
export type Betrayal = { at: number; until: number | null };

export type PositionSource = 'gps' | 'debug';

type Persisted = {
  /** 依存度（好感度） 0〜100 */
  affection: number;
  checkins: Checkin[];
  unlockedFrames: string[];
  selectedFrame: string | null;
  onboarded: boolean;
  /** 福岡に行ったことを根に持っている。どこかの思い出の場所で思い出を作ると解ける */
  sulking: boolean;
  /** BGM をミュートしているか */
  bgmMuted: boolean;
  /** 福岡に入った記録（浮気の履歴） */
  betrayals: Betrayal[];
  /** 最後にアプリを開いていた時刻 (ms)。放置した時間の計算に使う */
  lastActiveAt: number;
  /** 引き留め中の誘い（一定時間で切れる） */
  invite: Invite | null;
  /** 依存度の自然減少をどの日（YYYY-MM-DD）まで計算したか。空なら未計算 */
  decayCheckedDay: string;
};

type Volatile = {
  position: LngLat | null;
  positionSource: PositionSource;
  zone: Zone;
  borderKm: number;
  mood: Mood;
  /** この時刻まではデレ状態を保つ (ms) */
  dereUntil: number;
  /** 表示中のセリフ */
  line: string;
  /** チェックイン圏内にいる思い出の場所の id */
  spotInRangeId: string | null;
  /** GPS シフター（デバッグ） */
  debugEnabled: boolean;
  /** 福岡からの帰り道。県境ゾーンでも病みにしない。佐賀の内側まで戻ったら false */
  returning: boolean;
};

export type SagaState = Persisted &
  Volatile & {
    set: (patch: Partial<Persisted & Volatile>) => void;
    reset: () => void;
  };

const initialPersisted: Persisted = {
  affection: 50,
  checkins: [],
  unlockedFrames: [],
  selectedFrame: null,
  onboarded: false,
  sulking: false,
  bgmMuted: false,
  betrayals: [],
  lastActiveAt: 0,
  invite: null,
  decayCheckedDay: '',
};

const initialVolatile: Volatile = {
  position: null,
  positionSource: 'gps',
  zone: 'safe',
  borderKm: Infinity,
  mood: 'normal',
  dereUntil: 0,
  line: '……見てるよ。',
  spotInRangeId: null,
  debugEnabled: false,
  returning: false,
};

export const useSagaStore = create<SagaState>()(
  persist(
    (set, get) => ({
      ...initialPersisted,
      ...initialVolatile,
      set: (patch) => set(patch),
      // 進捗（依存度・思い出・アイコン枠）とデレ状態だけ消す。現在地やシフターの状態は残す
      reset: () =>
        set({
          ...initialPersisted,
          onboarded: true,
          bgmMuted: get().bgmMuted,
          lastActiveAt: get().lastActiveAt,
          mood: initialVolatile.mood,
          dereUntil: 0,
          returning: false,
          line: initialVolatile.line,
        }),
    }),
    {
      name: 'saga-lock',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s): Persisted => ({
        affection: s.affection,
        checkins: s.checkins,
        unlockedFrames: s.unlockedFrames,
        selectedFrame: s.selectedFrame,
        onboarded: s.onboarded,
        sulking: s.sulking,
        bgmMuted: s.bgmMuted,
        betrayals: s.betrayals,
        lastActiveAt: s.lastActiveAt,
        invite: s.invite,
        decayCheckedDay: s.decayCheckedDay,
      }),
    },
  ),
);

/** バックグラウンドタスクから使う前に、保存データの読み込みを待つ */
export async function ensureHydrated() {
  if (!useSagaStore.persist.hasHydrated()) {
    await useSagaStore.persist.rehydrate();
  }
}
