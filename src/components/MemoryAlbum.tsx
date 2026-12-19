import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { spotById } from '../data/spots';
import { formatDuration } from '../logic/lines';
import { useSagaStore } from '../store/useSagaStore';
import { C } from '../theme';

type Entry =
  | { kind: 'memory'; at: number; spotId: string; line?: string; makeup?: boolean; invited?: boolean }
  | { kind: 'betrayal'; at: number; until: number | null };

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
const dateLabel = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
};
const timeLabel = (t: number) => {
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** 思い出と浮気の記録を、新しい順に日付ごとに並べたアルバム */
export function MemoryAlbum() {
  const checkins = useSagaStore((s) => s.checkins);
  const betrayals = useSagaStore((s) => s.betrayals);

  const days = useMemo(() => {
    const entries: Entry[] = [
      ...checkins.map((c) => ({ kind: 'memory' as const, ...c })),
      ...betrayals.map((b) => ({ kind: 'betrayal' as const, ...b })),
    ].sort((a, b) => b.at - a.at);
    const groups: { label: string; entries: Entry[] }[] = [];
    for (const e of entries) {
      const label = dateLabel(e.at);
      const last = groups.at(-1);
      if (last?.label === label) last.entries.push(e);
      else groups.push({ label, entries: [e] });
    }
    return groups;
  }, [checkins, betrayals]);

  if (days.length === 0) {
    return <Text style={styles.empty}>まだ思い出がないよ。……作りに行こ？</Text>;
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
      {days.map((day) => (
        <View key={day.label} style={{ gap: 8 }}>
          <Text style={styles.date}>{day.label}</Text>
          {day.entries.map((e) =>
            e.kind === 'memory' ? (
              <View key={`m${e.at}`} style={styles.item}>
                <Text style={styles.time}>{timeLabel(e.at)}</Text>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.title}>
                    {e.invited ? '引き留められて来た' : e.makeup ? '仲直りした' : '思い出を作った'}
                    <Text style={styles.place}>　{spotById(e.spotId)?.name ?? e.spotId}</Text>
                  </Text>
                  {e.line && <Text style={styles.quote}>「{e.line}」</Text>}
                </View>
              </View>
            ) : (
              <View key={`b${e.at}`} style={[styles.item, styles.betrayal]}>
                <Text style={[styles.time, { color: C.red }]}>{timeLabel(e.at)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, { color: C.red }]}>福岡に浮気した</Text>
                  <Text style={styles.place}>
                    {e.until === null ? '今も福岡にいる……' : `${formatDuration(e.until - e.at)}いた`}
                  </Text>
                </View>
              </View>
            ),
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  empty: { color: C.textDim, fontSize: 14, textAlign: 'center', paddingVertical: 32 },
  date: { color: C.pinkSoft, fontSize: 12, fontWeight: '800' },
  item: {
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
    borderColor: C.panelBorder,
    borderRadius: 14,
    padding: 10,
  },
  betrayal: { borderColor: '#5a1020', backgroundColor: 'rgba(255,31,61,0.06)' },
  time: { color: C.textDim, fontSize: 12, fontWeight: '700', width: 40 },
  title: { color: C.text, fontSize: 14, fontWeight: '700' },
  place: { color: C.textDim, fontSize: 12, fontWeight: '400' },
  quote: { color: C.pinkSoft, fontSize: 12, lineHeight: 18 },
});
