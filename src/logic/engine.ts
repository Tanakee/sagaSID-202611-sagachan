import LINES from '../data/lines.json';
import { SPOTS, spotById, type Spot } from '../data/spots';
import { buzz, isForeground, notify, playSound } from '../effects';
import { distanceMeters, judge, nearestSpot, spotInRange } from '../geo/judge';
import type { LngLat } from '../geo/types';
import {
  useSagaStore,
  type Betrayal,
  type Checkin,
  type Invite,
  type Mood,
  type PositionSource,
} from '../store/useSagaStore';
import { changeAffection, withTierLine } from './affection';
import {
  checkinLine,
  fill,
  lineKeyFor,
  notificationFor,
  pick,
  pickLine,
  repeatBetrayalLine,
  stayedLine,
  type Reply,
  type Vars,
} from './lines';
import { TIERS, tierOf } from './tiers';
import { nextState } from './transition';

/** 福岡に入ったときに下がる依存度 */
const BETRAYAL_PENALTY = 10;
/** 初めての思い出の場所で上がる依存度 / 2回目以降 */
const FIRST_CHECKIN_BONUS = 20;
const REPEAT_CHECKIN_BONUS = 5;
/** 引き留めに応じて誘われた場所へ行ったときに、さらに上がる依存度 */
const INVITE_BONUS = 10;
/** 引き留めの誘いが有効な時間 */
const INVITE_MS = 3 * 60 * 60 * 1000;

const inviteLines = LINES.invite as { notificationTitle: string; success: string[] };

/** まだ有効な引き留めの誘い（切れていたら null） */
export function activeInvite(invite: Invite | null, now = Date.now()): Invite | null {
  return invite && now - invite.at < INVITE_MS ? invite : null;
}

/** 引き留めで誘う場所：今日まだ思い出を作っていない場所のうち一番近いところ（全部済みなら一番近いところ） */
function chooseInviteSpot(pos: LngLat, checkins: Checkin[], now: number): Spot {
  const notYet = SPOTS.filter((sp) => !checkedInToday(checkins, sp.id, now));
  const pool = notYet.length > 0 ? notYet : SPOTS;
  return pool.reduce((best, sp) => (distanceMeters(pos, sp.lngLat) < distanceMeters(pos, best.lngLat) ? sp : best));
}

const isSameDay = (a: number, b: number) => {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};

/** 今日（端末の日付で）もうこの場所で思い出を作ったか */
export function checkedInToday(checkins: Checkin[], spotId: string, now = Date.now()) {
  return checkins.some((c) => c.spotId === spotId && isSameDay(c.at, now));
}

/**
 * 浮気の記録を更新する。福岡に入ったら記録を開き、出たら閉じる。
 * 「今も福岡にいる」記録が開いたままなら新しくは作らない（アプリを開き直したときに二重に数えないため）。
 */
function updateBetrayals(list: Betrayal[], inFukuoka: boolean, now: number) {
  const last = list.at(-1);
  const open = last !== undefined && last.until === null;
  if (inFukuoka && !open) return { list: [...list, { at: now, until: null }], started: true, endedMs: null };
  if (!inFukuoka && open) {
    return { list: [...list.slice(0, -1), { ...last, until: now }], started: false, endedMs: now - last.at };
  }
  return { list, started: false, endedMs: null };
}

/**
 * 位置が更新されるたびに呼ぶ。GPS（フォアグラウンド・バックグラウンド共通）と
 * GPS シフター（デバッグ）の両方からここに入ってくる。
 */
export function handlePosition(pos: LngLat, source: PositionSource) {
  const s = useSagaStore.getState();
  // シフター使用中は実際の GPS を無視する
  if (source === 'gps' && s.debugEnabled) return;

  const now = Date.now();
  const tier = tierOf(s.affection);
  // 病みになる距離は依存度の段階で変わる
  const { zone, borderKm, dereUntil, returning, sulking, mood } = nextState(s, judge(pos, TIERS[tier].nearKm), now);
  const inRange = spotInRange(pos);
  const nearest = nearestSpot(pos).spot;
  const betrayal = updateBetrayals(s.betrayals, zone === 'fukuoka', now);
  const count = betrayal.list.length;

  const patch: Parameters<typeof s.set>[0] = {
    position: pos,
    positionSource: source,
    zone,
    borderKm,
    dereUntil,
    returning,
    sulking,
    spotInRangeId: inRange?.id ?? null,
  };
  if (betrayal.list !== s.betrayals) patch.betrayals = betrayal.list;

  const moodChanged = mood !== s.mood;
  const zoneChanged = zone !== s.zone;
  if (moodChanged || zoneChanged) {
    patch.mood = mood;
    let line = pickLine(lineKeyFor(mood, zone, sulking), { spot: nearest.name, km: borderKm }, s.line, tier);
    // 引き留め：病みになった瞬間、思い出の場所へ誘う（誘い中ならその場所のまま）
    let inviteNote: { title: string; body: string } | null = null;
    if (mood === 'yami' && s.mood !== 'gekido' && !activeInvite(s.invite, now)) {
      const spot = chooseInviteSpot(pos, s.checkins, now);
      patch.invite = { spotId: spot.id, at: now };
      line = spot.invite;
      inviteNote = { title: fill(inviteLines.notificationTitle, { spot: spot.name }), body: spot.invite };
    }
    // 2回目以降の浮気は回数を数えて責める
    if (betrayal.started && count >= 2) line += `\n${repeatBetrayalLine(count)}`;
    // 福岡から戻ってきたら、何分いたかを責める
    const stayed = betrayal.endedMs !== null ? stayedLine(betrayal.endedMs) : null;
    if (stayed) line = `${stayed}\n${line}`;
    if (mood === 'gekido' && s.mood !== 'gekido') {
      const a = changeAffection(s.affection, -BETRAYAL_PENALTY);
      patch.affection = a.affection;
      line = withTierLine(line, a.tierLine);
    }
    patch.line = line;
    react(mood, s.mood, { spot: nearest.name, km: borderKm, count }, inviteNote);
    // 福岡から佐賀側に戻ってきた瞬間（閉じているときは「おかえり」通知）
    if (s.zone === 'fukuoka' && zone !== 'fukuoka') {
      buzz('warning');
      if (!isForeground()) {
        const n = notificationFor('welcomeBack', { spot: nearest.name });
        notify(n.title, stayed ? `${stayed}${n.body}` : n.body);
      }
    }
  }

  // 思い出の場所の圏内に入った瞬間（閉じているときは通知で誘う）。今日もう思い出を作った場所なら誘わない
  const canCheckin = inRange && (sulking || !checkedInToday(s.checkins, inRange.id, now));
  if (inRange && canCheckin && inRange.id !== s.spotInRangeId) {
    if (isForeground()) buzz('success');
    else {
      const n = notificationFor('arrive', { spot: inRange.name });
      notify(n.title, n.body);
    }
  }

  s.set(patch);
}

function react(mood: Mood, prev: Mood, vars: Vars, inviteNote: { title: string; body: string } | null) {
  if (mood === 'yami' && prev !== 'gekido') {
    playSound('yami');
    buzz('warning');
    if (!isForeground()) {
      const n = inviteNote ?? notificationFor('yami', vars);
      notify(n.title, n.body);
    }
  }
  if (mood === 'gekido') {
    playSound('alarm');
    buzz('error');
    if (!isForeground()) {
      const n = notificationFor((vars.count ?? 1) >= 2 ? 'gekidoRepeat' : 'gekido', vars);
      notify(n.title, n.body);
    }
  }
}

/**
 * チェックイン。圏内にいない・今日もうこの場所で思い出を作っていたら false。
 * ただし拗ねているときは、今日すでに来た場所でも仲直りのためにチェックインできる（依存度は上がらない）。
 * 引き留めで誘われた場所なら「引き留め成功」で依存度がさらに上がる。
 */
export function checkin(spotId: string): boolean {
  const s = useSagaStore.getState();
  const spot = spotById(spotId);
  if (!spot || s.spotInRangeId !== spotId) return false;
  const now = Date.now();
  const doneToday = checkedInToday(s.checkins, spotId, now);
  if (doneToday && !s.sulking) return false;

  const first = !s.checkins.some((c) => c.spotId === spotId);
  const invited = activeInvite(s.invite, now)?.spotId === spotId;
  const bonus = doneToday ? 0 : (first ? FIRST_CHECKIN_BONUS : REPEAT_CHECKIN_BONUS) + (invited ? INVITE_BONUS : 0);
  // 引き留め成功なら「来てくれた」の一言を前に付ける（拗ねていても、これで許してもらえる）
  const base = invited ? `${pick(inviteLines.success)}\n${checkinLine(spotId)}` : checkinLine(spotId, s.sulking);
  const { affection, tierLine } = changeAffection(s.affection, bonus);
  const line = withTierLine(base, tierLine);
  s.set({
    checkins: [
      ...s.checkins,
      { spotId, at: now, line, ...(s.sulking ? { makeup: true } : {}), ...(invited ? { invited: true } : {}) },
    ],
    unlockedFrames: s.unlockedFrames.includes(spot.frame.id)
      ? s.unlockedFrames
      : [...s.unlockedFrames, spot.frame.id],
    selectedFrame: first ? spot.frame.id : s.selectedFrame,
    affection,
    // デレが続く時間も依存度の段階で変わる
    dereUntil: now + TIERS[tierOf(affection)].dereMs,
    // 思い出を作ったら、どこで作っても引き留めは終わり
    invite: null,
    mood: 'dere',
    // どこの思い出の場所でも、思い出を作れば拗ねは解ける
    sulking: false,
    returning: false,
    line,
  });
  playSound('dere');
  buzz('success');
  return true;
}

/**
 * 進捗リセット（デモ用）。現在地は残したまま、表情とセリフをその場所に合わせて出し直す。
 * 演出（音・バイブ・通知・依存度の減点）は出さない。
 */
export function resetProgress() {
  const s = useSagaStore.getState();
  s.reset();
  const pos = s.position;
  if (!pos) return;
  const { zone, borderKm } = judge(pos);
  const { mood } = nextState({ dereUntil: 0, returning: false, sulking: false }, { zone, borderKm }, Date.now());
  useSagaStore.getState().set({
    zone,
    borderKm,
    mood,
    line: pickLine(lineKeyFor(mood, zone, false), { spot: nearestSpot(pos).spot.name, km: borderKm }, undefined, 'mid'),
  });
}

/** 選択式の返事 */
export function reply(r: Reply) {
  const s = useSagaStore.getState();
  const spot = s.position ? nearestSpot(s.position).spot.name : '佐賀';
  const { affection, tierLine } = changeAffection(s.affection, r.affection);
  s.set({ line: withTierLine(fill(r.response, { spot, km: s.borderKm }), tierLine), affection });
}
