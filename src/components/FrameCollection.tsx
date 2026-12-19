import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SPOTS } from '../data/spots';
import { useSagaStore } from '../store/useSagaStore';
import { C } from '../theme';
import { MemoryAlbum } from './MemoryAlbum';

/**
 * 「思い出」シート。タブで切り替える
 * - 場所：思い出の場所ごとの限定アイコン枠の一覧。解放済みの枠を選べる
 * - アルバム：思い出と浮気の記録
 */
export function FrameCollection({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<'spots' | 'album'>('spots');
  const betrayalCount = useSagaStore((s) => s.betrayals.length);
  const unlocked = useSagaStore((s) => s.unlockedFrames);
  const selected = useSagaStore((s) => s.selectedFrame);
  const checkins = useSagaStore((s) => s.checkins);
  const set = useSagaStore((s) => s.set);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.tabs}>
              {(
                [
                  ['spots', '思い出の場所'],
                  ['album', 'アルバム'],
                ] as const
              ).map(([key, label]) => (
                <Pressable key={key} onPress={() => setTab(key)} hitSlop={6}>
                  <Text style={[styles.tab, tab === key && styles.tabActive]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={styles.close}>×</Text>
            </Pressable>
          </View>
          {tab === 'album' ? (
            <>
              <Text style={styles.sub}>
                思い出 {checkins.length}回　浮気 {betrayalCount}回
              </Text>
              <MemoryAlbum />
            </>
          ) : (
            <>
              <Text style={styles.sub}>
                思い出 {new Set(checkins.map((c) => c.spotId)).size} / {SPOTS.length} か所
              </Text>
              <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
                {SPOTS.map((s) => {
                  const isUnlocked = unlocked.includes(s.frame.id);
                  const isSelected = selected === s.frame.id;
                  return (
                    <Pressable
                      key={s.id}
                      disabled={!isUnlocked}
                      onPress={() => set({ selectedFrame: s.frame.id })}
                      style={[styles.item, isSelected && { borderColor: C.pink }]}
                    >
                      <View
                        style={[
                          styles.swatch,
                          { borderColor: isUnlocked ? s.frame.color : '#333' },
                          !isUnlocked && styles.locked,
                        ]}
                      >
                        <Text style={{ color: isUnlocked ? s.frame.color : '#555', fontSize: 18 }}>
                          {isUnlocked ? '♡' : '?'}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.spot}>
                          {s.name}
                          <Text style={styles.tag}>　{s.tagline}</Text>
                        </Text>
                        <Text style={styles.frame}>{isUnlocked ? s.frame.name : '未解放（ここで思い出を作ると解放）'}</Text>
                      </View>
                      {isSelected && <Text style={styles.using}>使用中</Text>}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '80%',
    backgroundColor: C.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderColor: C.panelBorder,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tabs: { flexDirection: 'row', gap: 16 },
  tab: { color: C.textDim, fontSize: 16, fontWeight: '800', paddingBottom: 4 },
  tabActive: { color: C.text, borderBottomWidth: 2, borderBottomColor: C.pink },
  close: { color: C.textDim, fontSize: 24 },
  sub: { color: C.textDim, fontSize: 12 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: C.panelBorder,
    borderRadius: 14,
    padding: 10,
  },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  locked: { borderStyle: 'dashed' },
  spot: { color: C.text, fontWeight: '700', fontSize: 14 },
  tag: { color: C.textDim, fontWeight: '400', fontSize: 11 },
  frame: { color: C.pinkSoft, fontSize: 12, marginTop: 2 },
  using: { color: C.pink, fontSize: 11, fontWeight: '800' },
});
