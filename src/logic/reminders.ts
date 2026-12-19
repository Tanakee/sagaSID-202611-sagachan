import * as Notifications from 'expo-notifications';

import LINES from '../data/lines.json';
import { useSagaStore } from '../store/useSagaStore';
import { applyDailyDecay, currentTier, dayKey } from './affection';
import { pick } from './lines';
import type { Tier } from './tiers';

/**
 * 時間で起きる出来事（位置が変わらなくても佐賀ちゃんが絡んでくる）。
 * - 放置通知：アプリを閉じてから 3 / 8 / 24 時間で通知（情緒不安定のときは 1 時間でも）。開いたらキャンセル
 * - 依存度の自然減少：アプリを開いたとき、思い出を作らなかった日の分だけ下げる
 * - 0時の通知：毎日 0:00 に「起きてる？」
 * - おかえりのセリフ：しばらく放置してから開くと、放置した時間に応じて責める
 * どれも端末内のローカル通知の予約だけで動く（サーバー不要）。
 */

type Absence = { afterHours: number; onlyTier?: Tier; title: string; body: string };
type Welcome = { afterHours: number; lines: string[] };

const absence = LINES.absence.notifications as Absence[];
// 大きい順に並べておき、最初に当てはまったものを使う
const welcome = [...(LINES.absence.welcome as Welcome[])].sort((a, b) => b.afterHours - a.afterHours);
const midnight = LINES.midnight as { title: string; body: string }[];

const HOUR = 60 * 60 * 1000;
const absenceId = (i: number) => `saga-absence-${i}`;
const MIDNIGHT_ID = 'saga-midnight';

async function cancelAbsenceReminders() {
  await Promise.all(absence.map((_, i) => Notifications.cancelScheduledNotificationAsync(absenceId(i)).catch(() => {})));
}

async function scheduleAbsenceReminders(from: number) {
  await cancelAbsenceReminders();
  const tier = currentTier();
  await Promise.all(
    absence.map((a, i) =>
      a.onlyTier && a.onlyTier !== tier
        ? null
        : Notifications.scheduleNotificationAsync({
            identifier: absenceId(i),
            content: { title: a.title, body: a.body, sound: 'default' },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: from + a.afterHours * HOUR },
          }),
    ),
  );
}

/** 毎日 0:00 の通知を予約し直す（文面は起動のたびに選び直す） */
export async function scheduleMidnightReminder() {
  try {
    await Notifications.cancelScheduledNotificationAsync(MIDNIGHT_ID).catch(() => {});
    const n = pick(midnight);
    await Notifications.scheduleNotificationAsync({
      identifier: MIDNIGHT_ID,
      content: { title: n.title, body: n.body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 0, minute: 0 },
    });
  } catch (e) {
    console.warn('schedule midnight failed', e);
  }
}

/** 放置した時間に応じたおかえりのセリフ。短ければ null */
export function welcomeLine(awayMs: number): string | null {
  const w = welcome.find((x) => awayMs >= x.afterHours * HOUR);
  return w ? pick(w.lines) : null;
}

/** アプリを開いたとき（起動時も含む） */
export function onForeground() {
  const now = Date.now();
  cancelAbsenceReminders().catch(() => {});
  const decay = applyDailyDecay(now);
  const s = useSagaStore.getState();
  // 依存度が下がったならそれを言う。なければ放置した時間を責める。病み・激怒のセリフは上書きしない
  const line =
    s.mood === 'gekido' || s.mood === 'yami'
      ? null
      : (decay ?? (s.lastActiveAt > 0 && s.mood === 'normal' ? welcomeLine(now - s.lastActiveAt) : null));
  s.set({ lastActiveAt: now, ...(line ? { line } : {}) });
}

/**
 * デモ用：「昨日1日」を計算し直して、依存度の自然減少を起こす。
 * 昨日チェックインしていた場合は減らない（その日は会いに来ている）
 */
export function simulateDayPassed() {
  const d = new Date();
  useSagaStore.getState().set({ decayCheckedDay: dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 2)) });
  const line = applyDailyDecay();
  useSagaStore.getState().set({ line: line ?? '……昨日はちゃんと会いに来てくれたもんね。' });
}

/** アプリを閉じたとき（ホームに戻した・別のアプリに切り替えた） */
export function onBackground() {
  const now = Date.now();
  useSagaStore.getState().set({ lastActiveAt: now });
  scheduleAbsenceReminders(now).catch((e) => console.warn('schedule absence failed', e));
}

/** デモ用：最初の放置通知を数秒後に出す。アプリをホームに戻して待つ */
export async function previewAbsenceReminder(seconds = 5) {
  const a = absence[0];
  await Notifications.scheduleNotificationAsync({
    content: { title: a.title, body: a.body, sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
  });
}
