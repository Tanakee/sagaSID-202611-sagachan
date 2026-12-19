import { distanceMeters, judge, nearestSpot } from '../geo/judge';
import type { LngLat } from '../geo/types';

/** 何も起きない区間の判定に使う距離 */
const QUIET_BORDER_KM = 3.5;
const QUIET_SPOT_M = 1200;
/** 何も起きない区間で、1コマに進める最大の点数（= 何倍速か） */
const FAST_FACTOR = 8;

/** ルートを stepM ごとの点に分割する */
export function densify(points: LngLat[], stepM: number): LngLat[] {
  const out: LngLat[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const n = Math.max(1, Math.round(distanceMeters(a, b) / stepM));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** 佐賀県内で、県境からも思い出の場所からも離れている（何も起きない）点か */
function isQuiet(p: LngLat): boolean {
  const { zone, borderKm } = judge(p);
  return zone === 'safe' && borderKm > QUIET_BORDER_KM && nearestSpot(p).meters > QUIET_SPOT_M;
}

/**
 * デモ再生で実際に1コマずつ流す点の列を作る。
 * 何も起きない区間は最大 FAST_FACTOR 倍速で飛ばし、県境の前後と思い出の場所の手前は1点ずつ進める。
 * 終点は必ず含める。
 */
export function buildPlayback(points: LngLat[], stepM = 300): LngLat[] {
  const pts = densify(points, stepM);
  const quiet = pts.map(isQuiet);
  const frames: LngLat[] = [];
  let i = 0;
  while (i < pts.length) {
    frames.push(pts[i]);
    let step = 1;
    while (step < FAST_FACTOR && quiet[i] && quiet[i + step]) step++;
    i += step;
  }
  if (frames[frames.length - 1] !== pts[pts.length - 1]) frames.push(pts[pts.length - 1]);
  return frames;
}
