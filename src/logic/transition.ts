import type { Judgement } from '../geo/judge';
import type { Mood } from '../store/useSagaStore';

type Flags = { dereUntil: number; returning: boolean; sulking: boolean };

/**
 * 位置の判定結果から、次の表情と印（帰り道・拗ね）を決める純粋関数。
 *
 * - 福岡に入ったら「帰り道」と「拗ね」の印を付ける
 * - 帰り道の印がある間は、県境ゾーンでも病みにしない（拗ねた通常顔）。佐賀の内側まで戻ったら消える
 * - 拗ねの印は、どこかの思い出の場所で思い出を作る（checkin）まで消えない
 * - 県境ゾーン・福岡に入ったらデレは解除
 */
export function nextState(prev: Flags, j: Judgement, now: number) {
  const { zone, borderKm } = j;
  const dereUntil = zone === 'near' || zone === 'fukuoka' ? 0 : prev.dereUntil;
  const returning = zone === 'fukuoka' ? true : zone === 'safe' ? false : prev.returning;
  const sulking = zone === 'fukuoka' ? true : prev.sulking;

  let mood: Mood;
  if (zone === 'fukuoka') mood = 'gekido';
  else if (zone === 'near') mood = returning ? 'normal' : 'yami';
  else if (dereUntil > now) mood = 'dere';
  else mood = 'normal';

  return { zone, borderKm, dereUntil, returning, sulking, mood };
}
