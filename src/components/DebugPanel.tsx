import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { spotById } from '../data/spots';
import type { LngLat } from '../geo/types';
import { DEMO_ROUTES, enableShifter, playRoute, stopRoute, warp } from '../location/shifter';
import { activeInvite, resetProgress } from '../logic/engine';
import { changeAffection } from '../logic/affection';
import { previewAbsenceReminder, simulateDayPassed } from '../logic/reminders';
import { useSagaStore } from '../store/useSagaStore';
import { C } from '../theme';

/** デモ用のワンタップ移動先 */
const QUICK_WARPS: { label: string; pos: LngLat; color: string }[] = [
  { label: '佐賀に戻る', pos: [130.2972, 33.2643], color: C.pink }, // 佐賀駅（通常）
  { label: '県境ギリギリ', pos: [130.524, 33.428], color: '#8a7cff' }, // 基山（病み）
  { label: '県外に出る', pos: [130.516, 33.485], color: C.red }, // 筑紫野（激怒）
  { label: '嬉野温泉へ', pos: spotById('ureshino')!.lngLat, color: '#ffb3d9' }, // チェックイン圏内（デレ）
];

/** GPS シフター。デモでは自分の端末でこれを操作する */
export function DebugPanel({ onClose }: { onClose: () => void }) {
  const debugEnabled = useSagaStore((s) => s.debugEnabled);
  const zone = useSagaStore((s) => s.zone);
  const position = useSagaStore((s) => s.position);
  const [playing, setPlaying] = useState<string | null>(null);
  const invite = useSagaStore((s) => s.invite);
  const invitedSpot = spotById(activeInvite(invite)?.spotId ?? '');
  // 引き留め中は「誘われた場所へ」を足す（引き留め成功をすぐ見せられるように）
  const warps = invitedSpot
    ? [...QUICK_WARPS, { label: `誘われた場所へ（${invitedSpot.name.split('（')[0]}）`, pos: invitedSpot.lngLat, color: '#ffffff' }]
    : QUICK_WARPS;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={styles.title}>GPSシフター</Text>
        <Pressable onPress={onClose} hitSlop={12}>
          <Text style={styles.close}>×</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>位置を上書きする（実GPSを無視）</Text>
        <Switch
          value={debugEnabled}
          onValueChange={(v) => {
            setPlaying(null);
            enableShifter(v);
          }}
          trackColor={{ true: C.pink, false: '#333' }}
        />
      </View>
      <Text style={styles.hint}>ON の間は地図をタップした場所へワープします</Text>

      <View style={styles.quickRow}>
        {warps.map((q) => (
          <Pressable
            key={q.label}
            style={[styles.quick, { borderColor: q.color }]}
            onPress={() => {
              stopRoute();
              setPlaying(null);
              warp(q.pos);
            }}
          >
            <Text style={[styles.quickText, { color: q.color }]}>{q.label}</Text>
          </Pressable>
        ))}
      </View>

      {DEMO_ROUTES.map((r) => (
        <Pressable
          key={r.id}
          style={[styles.btn, playing === r.id && styles.btnActive]}
          onPress={() => {
            setPlaying(r.id);
            playRoute(r, { onEnd: () => setPlaying(null) });
          }}
        >
          <Text style={styles.btnText}>▶ {r.name}</Text>
        </Pressable>
      ))}

      <View style={styles.row}>
        <Pressable
          style={[styles.btn, styles.half]}
          onPress={() => {
            stopRoute();
            setPlaying(null);
          }}
        >
          <Text style={styles.btnText}>■ 停止</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.half]} onPress={resetProgress}>
          <Text style={styles.btnText}>進捗リセット</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        {[-20, 20].map((d) => (
          <Pressable
            key={d}
            style={[styles.btn, styles.half]}
            onPress={() => {
              const s = useSagaStore.getState();
              const { affection, tierLine } = changeAffection(s.affection, d);
              s.set({ affection, ...(tierLine ? { line: tierLine } : {}) });
            }}
          >
            <Text style={styles.btnText}>依存度 {d > 0 ? `+${d}` : d}</Text>
          </Pressable>
        ))}
        <Pressable style={[styles.btn, styles.half]} onPress={simulateDayPassed}>
          <Text style={styles.btnText}>1日放置</Text>
        </Pressable>
      </View>

      <Pressable style={styles.btn} onPress={() => previewAbsenceReminder(5).catch(() => {})}>
        <Text style={styles.btnText}>放置通知を5秒後に出す（押したらホームに戻る）</Text>
      </Pressable>

      <Text style={styles.hint}>
        zone: {zone} / {position ? `${position[1].toFixed(4)}, ${position[0].toFixed(4)}` : '位置なし'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: 'rgba(0,0,0,0.92)',
    borderColor: C.pinkDim,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { color: C.pink, fontWeight: '800', fontSize: 15 },
  close: { color: C.textDim, fontSize: 22 },
  label: { color: C.text, fontSize: 13, flex: 1 },
  hint: { color: C.textDim, fontSize: 11 },
  btn: { borderWidth: 1, borderColor: C.pinkDim, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 10 },
  btnActive: { backgroundColor: C.pinkDim },
  btnText: { color: C.pinkSoft, fontSize: 13, fontWeight: '600' },
  half: { flex: 1, alignItems: 'center' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quick: {
    flexGrow: 1,
    flexBasis: '45%',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  quickText: { fontSize: 14, fontWeight: '800' },
});
