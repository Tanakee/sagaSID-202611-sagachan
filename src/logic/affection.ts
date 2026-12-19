import LINES from '../data/lines.json';
import { useSagaStore } from '../store/useSagaStore';
import { fill, pick } from './lines';
import { TIERS, tierOf, type Tier } from './tiers';

/** 思い出を作らなかった日ごとに下がる依存度 */
const DECAY_PER_DAY = 5;
/** 一度に下げる日数の上限（長く放置しても一気に 0 にはしない） */
const MAX_DECAY_DAYS = 6;
/** さかのぼって数える日数の上限 */
const MAX_LOOKBACK_DAYS = 60;

const tierChange = LINES.tierChange as Record<'toLow' | 'toHigh' | 'lowToMid' | 'highToMid', string>;
const decayLines = LINES.decay as string[];

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * 依存度を増減する。段階（情緒不安定 / 通常運転 / 重愛）が変わったら、
 * 佐賀ちゃんがそれを告げる一言（tierLine）も返す。
 */
export function changeAffection(prev: number, delta: number): { affection: number; tierLine: string | null } {
  const affection = clamp(prev + delta);
  const from = tierOf(prev);
  const to = tierOf(affection);
  if (from === to) return { affection, tierLine: null };
  const key = to === 'low' ? 'toLow' : to === 'high' ? 'toHigh' : from === 'low' ? 'lowToMid' : 'highToMid';
  return { affection, tierLine: tierChange[key].replaceAll('{km}', String(TIERS[to].nearKm)) };
}

/** セリフに段階が変わった一言を付け足す */
export const withTierLine = (line: string, tierLine: string | null) => (tierLine ? `${line}\n${tierLine}` : line);

export const currentTier = (): Tier => tierOf(useSagaStore.getState().affection);

/** 端末の日付で YYYY-MM-DD */
export function dayKey(t: number | Date): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * 依存度の自然減少。前回計算した日の翌日から昨日までのうち、思い出を作らなかった日の数だけ下げる。
 * アプリを開いたときに呼ぶ。下がったら佐賀ちゃんのセリフを返す（なければ null）。
 */
export function applyDailyDecay(now = Date.now()): string | null {
  const s = useSagaStore.getState();
  const today = new Date(now);
  const yesterday = dayKey(addDays(today, -1));
  // 初回は計算の起点を決めるだけ（さかのぼって下げない）
  if (!s.decayCheckedDay) {
    s.set({ decayCheckedDay: yesterday });
    return null;
  }
  if (s.decayCheckedDay >= yesterday) return null;

  const days = new Set(s.checkins.map((c) => dayKey(c.at)));
  let missed = 0;
  for (let i = 1; i <= MAX_LOOKBACK_DAYS; i++) {
    const key = dayKey(addDays(today, -i));
    if (key <= s.decayCheckedDay) break;
    if (!days.has(key)) missed++;
  }
  if (missed === 0) {
    s.set({ decayCheckedDay: yesterday });
    return null;
  }
  const { affection, tierLine } = changeAffection(s.affection, -DECAY_PER_DAY * Math.min(missed, MAX_DECAY_DAYS));
  s.set({ decayCheckedDay: yesterday, affection });
  return withTierLine(fill(pick(decayLines), { count: missed }), tierLine);
}
