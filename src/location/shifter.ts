import ROUTES from '../data/routes.json';
import type { LngLat } from '../geo/types';
import { handlePosition } from '../logic/engine';
import { useSagaStore } from '../store/useSagaStore';
import { buildPlayback } from './pacing';

export type DemoRoute = { id: string; name: string; points: LngLat[] };
export const DEMO_ROUTES = ROUTES.routes as DemoRoute[];

let timer: ReturnType<typeof setInterval> | null = null;

export function enableShifter(on: boolean) {
  stopRoute();
  useSagaStore.getState().set({ debugEnabled: on, positionSource: on ? 'debug' : 'gps' });
}

/** 指定地点へワープ */
export function warp(pos: LngLat) {
  if (!useSagaStore.getState().debugEnabled) enableShifter(true);
  handlePosition(pos, 'debug');
}

/**
 * ルートを早送り再生する（1コマ 300m / 0.25秒）。
 * 何も起きない区間は最大4倍速で飛ばし、県境の前後と思い出の場所の手前は通常の速さで見せる。
 */
export function playRoute(route: DemoRoute, opts: { stepM?: number; intervalMs?: number; onEnd?: () => void } = {}) {
  if (!useSagaStore.getState().debugEnabled) enableShifter(true);
  stopRoute();
  const frames = buildPlayback(route.points, opts.stepM ?? 300);
  let i = 0;
  timer = setInterval(() => {
    handlePosition(frames[i], 'debug');
    i++;
    if (i >= frames.length) {
      stopRoute();
      opts.onEnd?.();
    }
  }, opts.intervalMs ?? 250);
}

export function stopRoute() {
  if (timer) clearInterval(timer);
  timer = null;
}

export const isPlaying = () => timer !== null;
