import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { SPOTS } from '../data/spots';
import { distanceMeters } from '../geo/judge';
import { activeInvite, checkedInToday, checkin, reply } from '../logic/engine';
import { lineKeyFor, repliesFor } from '../logic/lines';
import { TIERS, tierOf } from '../logic/tiers';
import { useSagaStore, type Mood } from '../store/useSagaStore';
import { C, MOOD_META } from '../theme';

/**
 * 表情ごとのアイコン画像（元画像から顔まわりを正方形に切り抜いたもの）。
 * 未登録のステートは顔文字のプレースホルダーで表示される。
 */
const FACE_IMAGES: Partial<Record<Mood, number>> = {
  normal: require('../../assets/saga-chan/normal.jpg'),
  yami: require('../../assets/saga-chan/yami.jpg'),
  gekido: require('../../assets/saga-chan/gekido.jpg'),
  dere: require('../../assets/saga-chan/dere.jpg'),
};

const MOODS: Mood[] = ['normal', 'yami', 'gekido', 'dere'];

const frameColor = (id: string | null) => SPOTS.find((s) => s.frame.id === id)?.frame.color;

export function SagaChan() {
  const mood = useSagaStore((s) => s.mood);
  const zone = useSagaStore((s) => s.zone);
  const line = useSagaStore((s) => s.line);
  const affection = useSagaStore((s) => s.affection);
  const borderKm = useSagaStore((s) => s.borderKm);
  const selectedFrame = useSagaStore((s) => s.selectedFrame);
  const spotInRangeId = useSagaStore((s) => s.spotInRangeId);

  const meta = MOOD_META[mood];
  const ring = frameColor(selectedFrame) ?? meta.color;
  const spotInRange = SPOTS.find((s) => s.id === spotInRangeId);
  const sulking = useSagaStore((s) => s.sulking);
  const checkins = useSagaStore((s) => s.checkins);
  const betrayalCount = useSagaStore((s) => s.betrayals.length);
  const position = useSagaStore((s) => s.position);
  const invite = useSagaStore((s) => s.invite);
  const tier = tierOf(affection);
  // 引き留め中：誘われた場所と、そこまでの距離（その場所の圏内に着いたらチェックインボタンに任せる）
  const invitedSpot = SPOTS.find((s) => s.id === activeInvite(invite)?.spotId);
  const inviteKm = invitedSpot && position ? distanceMeters(position, invitedSpot.lngLat) / 1000 : null;
  const showInvite = invitedSpot && invitedSpot.id !== spotInRangeId;
  // 同じ場所は1日1回まで（拗ねているときは仲直りのために何度でも）
  const doneToday = spotInRange ? !sulking && checkedInToday(checkins, spotInRange.id) : false;
  const replies = repliesFor(lineKeyFor(mood, zone, sulking));
  // 拗ね中は表情は「通常」のまま、ラベルだけ「拗ね」にする
  const moodLabel = mood === 'normal' && sulking ? '拗ね' : meta.label;

  // 激怒：横に揺れる / 病み：ゆっくり沈む
  // X と Y の値・補間は固定して使い回す（再描画のたびに作り直すと、動いている途中のアニメーションが乱れるため）
  const anim = useRef<{
    x: Animated.Value;
    y: Animated.Value;
    tx: Animated.AnimatedInterpolation<number>;
    ty: Animated.AnimatedInterpolation<number>;
  } | null>(null);
  if (!anim.current) {
    const x = new Animated.Value(0);
    const y = new Animated.Value(0);
    anim.current = {
      x,
      y,
      tx: x.interpolate({ inputRange: [-1, 1], outputRange: [-8, 8] }),
      ty: y.interpolate({ inputRange: [0, 1], outputRange: [0, 12] }),
    };
  }
  const loop = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const { x, y } = anim.current!;
    loop.current?.stop();
    loop.current = null;
    x.setValue(0);
    y.setValue(0);
    if (mood === 'gekido') {
      loop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(x, { toValue: 1, duration: 60, useNativeDriver: true }),
          Animated.timing(x, { toValue: -1, duration: 60, useNativeDriver: true }),
          Animated.timing(x, { toValue: 0, duration: 60, useNativeDriver: true }),
          Animated.delay(500),
        ]),
      );
    } else if (mood === 'yami') {
      loop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(y, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(y, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      );
    }
    loop.current?.start();
    return () => {
      loop.current?.stop();
    };
  }, [mood]);

  const image = FACE_IMAGES[mood];

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Animated.View
          style={[
            styles.face,
            { borderColor: ring, shadowColor: meta.color, transform: [{ translateX: anim.current.tx }, { translateY: anim.current.ty }] },
          ]}
        >
          {/* 4枚とも常に読み込んでおき、表示だけ切り替える（切り替え時のちらつき防止） */}
          {MOODS.map((m) =>
            FACE_IMAGES[m] ? (
              <Image
                key={m}
                source={FACE_IMAGES[m]}
                style={[styles.faceImage, { opacity: m === mood ? 1 : 0 }]}
                fadeDuration={0}
              />
            ) : null,
          )}
          {!image && (
            <Text style={[styles.faceText, { color: meta.color }, mood === 'yami' && styles.dead]}>{meta.face}</Text>
          )}
        </Animated.View>

        <View style={{ flex: 1 }}>
          <View style={styles.headerRow}>
            <Text style={styles.name}>佐賀ちゃん</Text>
            <Text style={[styles.mood, { color: meta.color, borderColor: meta.color }]}>{moodLabel}</Text>
          </View>
          <Text style={styles.meter}>
            依存度 {affection}
            <Text style={[styles.tier, tier === 'low' && styles.tierLow, tier === 'high' && styles.tierHigh]}>
              　{TIERS[tier].label}
            </Text>
            {betrayalCount > 0 && <Text style={styles.betrayal}>　浮気 {betrayalCount}回</Text>}
          </Text>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${affection}%`, backgroundColor: meta.color }]} />
          </View>
          {Number.isFinite(borderKm) && zone !== 'fukuoka' && (
            <Text style={styles.border}>福岡県境まで {borderKm.toFixed(1)} km</Text>
          )}
        </View>
      </View>

      <View style={[styles.bubble, { borderColor: meta.color }]}>
        <Text style={styles.line}>{line}</Text>
      </View>

      {showInvite && (
        <View style={styles.invite}>
          <Text style={styles.inviteText}>
            ♡ {invitedSpot.name}で待ってる{inviteKm !== null ? `　あと ${inviteKm.toFixed(1)} km` : ''}
          </Text>
        </View>
      )}

      {spotInRange &&
        (doneToday ? (
          <View style={[styles.checkin, styles.checkinDone]}>
            <Text style={styles.checkinDoneText}>今日はもう{spotInRange.name}で思い出を作ったよ。また明日ね</Text>
          </View>
        ) : (
          <Pressable style={styles.checkin} onPress={() => checkin(spotInRange.id)}>
            <Text style={styles.checkinText}>♡ {spotInRange.name}で思い出を作る</Text>
          </Pressable>
        ))}

      <View style={styles.replies}>
        {replies.map((r) => (
          <Pressable key={r.label} style={styles.reply} onPress={() => reply(r)}>
            <Text style={styles.replyText}>{r.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: C.panel,
    borderColor: C.panelBorder,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 10,
  },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  face: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 3,
    backgroundColor: '#140810',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    overflow: 'visible',
  },
  faceImage: { position: 'absolute', width: 98, height: 98, borderRadius: 49 },
  faceText: { fontSize: 17, fontWeight: '700' },
  dead: { opacity: 0.55 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { color: C.text, fontSize: 18, fontWeight: '800' },
  mood: { fontSize: 12, fontWeight: '700', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  meter: { color: C.textDim, fontSize: 12, marginTop: 6 },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#2a1020', marginTop: 4, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  border: { color: C.textDim, fontSize: 12, marginTop: 6 },
  bubble: { borderWidth: 1, borderRadius: 16, padding: 12, backgroundColor: '#12060d' },
  line: { color: C.text, fontSize: 15, lineHeight: 22 },
  checkin: { backgroundColor: C.pink, borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  checkinText: { color: '#1a0010', fontWeight: '800', fontSize: 15 },
  checkinDone: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.pinkDim, paddingHorizontal: 12 },
  checkinDoneText: { color: C.textDim, fontWeight: '700', fontSize: 13, textAlign: 'center' },
  betrayal: { color: C.red, fontWeight: '700' },
  tier: { color: C.textDim, fontWeight: '700' },
  tierLow: { color: '#8a7cff' },
  tierHigh: { color: C.pink },
  invite: {
    borderWidth: 1,
    borderColor: C.pink,
    borderStyle: 'dashed',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  inviteText: { color: C.pinkSoft, fontWeight: '800', fontSize: 13 },
  replies: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reply: { borderWidth: 1, borderColor: C.pinkDim, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  replyText: { color: C.pinkSoft, fontSize: 13, fontWeight: '600' },
});
