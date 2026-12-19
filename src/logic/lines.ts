import LINES from '../data/lines.json';
import type { Zone } from '../geo/types';
import type { Mood } from '../store/useSagaStore';
import type { Tier } from './tiers';

/** sulk = 福岡帰りで拗ねている（表情は通常） */
export type LineKey = Mood | 'outside' | 'sulk';
export type TimeOfDay = 'day' | 'night';

export type Reply = { label: string; response: string; affection: number };

type StateLines = Record<TimeOfDay, string[]>;

const states = LINES.states as Record<LineKey, StateLines>;
const checkinLines = LINES.checkin as Record<string, string>;
const replies = LINES.replies as Record<LineKey, Reply[]>;
type NotificationKind = 'yami' | 'gekido' | 'gekidoRepeat' | 'arrive' | 'welcomeBack';
const notifications = LINES.notifications as Record<NotificationKind, { title: string; body: string }>;
const forgiveLines = LINES.forgive as string[];
const betrayalLines = LINES.betrayal as { repeat: string[]; stayed: string[] };
const tierLines = LINES.tierLines as Partial<Record<Tier, Partial<Record<LineKey, string[]>>>>;

export function timeOfDay(date = new Date()): TimeOfDay {
  const h = date.getHours();
  return h >= 5 && h < 18 ? 'day' : 'night';
}

export function lineKeyFor(mood: Mood, zone: Zone, sulking = false): LineKey {
  if (mood !== 'normal') return mood;
  if (sulking) return 'sulk';
  return zone === 'outside' ? 'outside' : mood;
}

export type Vars = { spot?: string; km?: number; count?: number; duration?: string };

export function fill(text: string, vars: Vars): string {
  return text
    .replaceAll('{spot}', vars.spot ?? '佐賀')
    .replaceAll('{km}', vars.km !== undefined && Number.isFinite(vars.km) ? vars.km.toFixed(1) : '?')
    .replaceAll('{count}', String(vars.count ?? 1))
    .replaceAll('{duration}', vars.duration ?? 'ずっと');
}

/** 経過時間を「1時間5分」のように書く（最低1分） */
export function formatDuration(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}分`;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
}

/** 2回目以降の浮気のとき、セリフに付け足す一言 */
export function repeatBetrayalLine(count: number): string {
  return fill(pick(betrayalLines.repeat), { count });
}

/** 福岡から帰ってきたとき、何分いたかを責める一言 */
export function stayedLine(ms: number): string {
  return fill(pick(betrayalLines.stayed), { duration: formatDuration(ms) });
}

export function pick<T>(arr: T[], avoid?: T): T {
  if (arr.length > 1 && avoid !== undefined) {
    const others = arr.filter((x) => x !== avoid);
    return others[Math.floor(Math.random() * others.length)];
  }
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * ステート × 時間帯 からセリフを1つ選ぶ。直前と同じセリフは避ける。
 * 依存度の段階が low / high のときは、その段階のセリフも候補に混ざる
 */
export function pickLine(key: LineKey, vars: Vars, previous?: string, tier: Tier = 'mid'): string {
  const set = [...states[key][timeOfDay()], ...(tierLines[tier]?.[key] ?? [])];
  const candidates = set.map((t) => fill(t, vars));
  return pick(candidates, previous);
}

/** チェックイン時のセリフ。拗ねていたら「許してあげる」を前に付ける */
export function checkinLine(spotId: string, wasSulking = false): string {
  const line = checkinLines[spotId] ?? '来てくれてありがと。大好き。';
  return wasSulking ? `${pick(forgiveLines)}\n${line}` : line;
}

export function repliesFor(key: LineKey): Reply[] {
  return replies[key] ?? [];
}

export function notificationFor(kind: NotificationKind, vars: Vars) {
  const n = notifications[kind];
  return { title: fill(n.title, vars), body: fill(n.body, vars) };
}
