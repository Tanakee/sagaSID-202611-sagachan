import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import distance from '@turf/distance';
import { point } from '@turf/helpers';
import type { Feature, MultiPolygon, Polygon } from 'geojson';

import sagaGeo from '../data/geo/saga.json';
import fukuokaGeo from '../data/geo/fukuoka.json';
import { SPOTS, type Spot } from '../data/spots';
import type { LngLat, Zone } from './types';

/** 福岡県境からこの距離 (km) 以内に入ると「病み」 */
export const NEAR_BORDER_KM = 3;

export const SAGA = sagaGeo as unknown as Feature<MultiPolygon | Polygon>;
export const FUKUOKA = fukuokaGeo as unknown as Feature<MultiPolygon | Polygon>;

// --- 県境までの距離（高速版） ---------------------------------------------
// 位置が変わるたびに呼ばれるので軽くしておく。
// 1. 福岡県の外周のうち、佐賀県の周り（外接矩形 + 余白）にある線分だけを起動時に取り出す
// 2. 佐賀付近を中心にした平面座標 (km) に変換し、点と線分の距離を平面で計算する
//    （この範囲なら球面計算との差は数メートル程度）

const LAT0 = 33.25;
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LNG = 111.32 * Math.cos((LAT0 * Math.PI) / 180);
const toKm = ([lng, lat]: LngLat | number[]): [number, number] => [lng * KM_PER_DEG_LNG, lat * KM_PER_DEG_LAT];

function polygonsOf(f: Feature<MultiPolygon | Polygon>): number[][][][] {
  return f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
}

/** 佐賀県の外接矩形を、この度数だけ広げた範囲の線分を使う（約30km） */
const MARGIN_DEG = 0.3;

const borderSegments: Float64Array = (() => {
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
  for (const poly of polygonsOf(SAGA))
    for (const ring of poly)
      for (const [lng, lat] of ring) {
        minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng);
        minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
      }
  minLng -= MARGIN_DEG; minLat -= MARGIN_DEG; maxLng += MARGIN_DEG; maxLat += MARGIN_DEG;
  const inBox = ([lng, lat]: number[]) => lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;

  const segs: number[] = [];
  for (const poly of polygonsOf(FUKUOKA))
    for (const ring of poly)
      for (let i = 0; i < ring.length - 1; i++) {
        if (!inBox(ring[i]) && !inBox(ring[i + 1])) continue;
        const [ax, ay] = toKm(ring[i]);
        const [bx, by] = toKm(ring[i + 1]);
        segs.push(ax, ay, bx, by);
      }
  return Float64Array.from(segs);
})();

function distanceToFukuokaKm(pos: LngLat): number {
  const [px, py] = toKm(pos);
  let min2 = Infinity;
  for (let i = 0; i < borderSegments.length; i += 4) {
    const ax = borderSegments[i], ay = borderSegments[i + 1];
    const dx = borderSegments[i + 2] - ax, dy = borderSegments[i + 3] - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + t * dx - px, ey = ay + t * dy - py;
    const d2 = ex * ex + ey * ey;
    if (d2 < min2) min2 = d2;
  }
  return Math.sqrt(min2);
}

export type Judgement = {
  zone: Zone;
  /** 福岡県境までの距離 (km)。福岡県内なら 0 */
  borderKm: number;
};

/**
 * 現在地を判定する。
 * - 福岡県の中 → fukuoka（激怒）
 * - 佐賀県内で福岡県境から nearKm 以内 → near（病み）。nearKm は依存度の段階で変わる（初期値 NEAR_BORDER_KM）
 * - 佐賀県内 → safe
 * - それ以外（長崎など） → outside
 */
export function judge(pos: LngLat, nearKm = NEAR_BORDER_KM): Judgement {
  const p = point(pos);
  if (booleanPointInPolygon(p, FUKUOKA)) return { zone: 'fukuoka', borderKm: 0 };
  const borderKm = distanceToFukuokaKm(pos);
  if (booleanPointInPolygon(p, SAGA)) {
    return { zone: borderKm <= nearKm ? 'near' : 'safe', borderKm };
  }
  // 県境の線上や簡略化の誤差で佐賀・福岡どちらにも入らない場合は、近ければ near 扱い
  if (borderKm <= nearKm) return { zone: 'near', borderKm };
  return { zone: 'outside', borderKm };
}

export function distanceMeters(a: LngLat, b: LngLat): number {
  return distance(point(a), point(b), { units: 'meters' });
}

export function nearestSpot(pos: LngLat): { spot: Spot; meters: number } {
  let best = SPOTS[0];
  let bestD = Infinity;
  for (const s of SPOTS) {
    const d = distanceMeters(pos, s.lngLat);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return { spot: best, meters: bestD };
}

/** チェックイン圏内にいる思い出の場所（なければ null） */
export function spotInRange(pos: LngLat): Spot | null {
  const { spot, meters } = nearestSpot(pos);
  return meters <= spot.radius ? spot : null;
}
