/**
 * 依存度の段階。依存度でエンディングにはせず、佐賀ちゃんの性格（束縛の強さ）が変わり続ける。
 * - low  ：情緒不安定。病みになる距離が広く、デレがすぐ冷め、放置通知がしつこい
 * - mid  ：通常運転（初期値 50 はここ。デモの挙動はこの段階）
 * - high ：重愛。病みになる距離が狭く（信じてくれている）、デレが長く続く
 */
export type Tier = 'low' | 'mid' | 'high';

export const TIERS: Record<Tier, { label: string; min: number; nearKm: number; dereMs: number }> = {
  low: { label: '情緒不安定', min: 0, nearKm: 5, dereMs: 15 * 60 * 1000 },
  mid: { label: '通常運転', min: 30, nearKm: 3, dereMs: 30 * 60 * 1000 },
  high: { label: '重愛', min: 70, nearKm: 2, dereMs: 60 * 60 * 1000 },
};

export function tierOf(affection: number): Tier {
  if (affection >= TIERS.high.min) return 'high';
  if (affection >= TIERS.mid.min) return 'mid';
  return 'low';
}
