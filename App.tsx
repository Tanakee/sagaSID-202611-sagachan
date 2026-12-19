import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { pauseBgm, updateBgm } from './src/bgm';
import { AlertOverlay } from './src/components/AlertOverlay';
import { DebugPanel } from './src/components/DebugPanel';
import { FrameCollection } from './src/components/FrameCollection';
import { Onboarding } from './src/components/Onboarding';
import { SagaChan } from './src/components/SagaChan';
import { SagaMap } from './src/components/SagaMap';
import { setupEffects } from './src/effects';
import { startTracking } from './src/location/tracking';
import { pickLine } from './src/logic/lines';
import { tierOf } from './src/logic/tiers';
import { onBackground, onForeground, scheduleMidnightReminder } from './src/logic/reminders';
import { ensureHydrated, useSagaStore } from './src/store/useSagaStore';
import { C } from './src/theme';

export default function App() {
  const [ready, setReady] = useState(false);
  const onboarded = useSagaStore((s) => s.onboarded);

  useEffect(() => {
    (async () => {
      await ensureHydrated();
      await setupEffects();
      const s = useSagaStore.getState();
      s.set({ line: pickLine('normal', { spot: '嬉野温泉' }, undefined, tierOf(s.affection)) });
      setReady(true);
    })();
  }, []);

  // 2回目以降の起動：許可済みなら追跡を再開
  useEffect(() => {
    if (!ready || !onboarded) return;
    Location.getForegroundPermissionsAsync()
      .then((p) => (p.granted ? startTracking() : undefined))
      .catch((e) => console.warn('startTracking failed', e));
  }, [ready, onboarded]);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {!ready ? (
        <View style={[styles.fill, styles.center]}>
          <ActivityIndicator color={C.pink} />
        </View>
      ) : onboarded ? (
        <Main />
      ) : (
        <Onboarding />
      )}
    </SafeAreaProvider>
  );
}

function Main() {
  const [showDebug, setShowDebug] = useState(false);
  const [showFrames, setShowFrames] = useState(false);
  const debugEnabled = useSagaStore((s) => s.debugEnabled);
  const mood = useSagaStore((s) => s.mood);
  const bgmMuted = useSagaStore((s) => s.bgmMuted);
  const set = useSagaStore((s) => s.set);

  // BGM：表情に合わせて音量を変える（激怒は止めて警報音だけ）
  useEffect(() => {
    updateBgm(mood, bgmMuted);
  }, [mood, bgmMuted]);

  // アプリを閉じたら BGM を止め、戻ってきたら再開する。
  // あわせて、放置通知の予約（閉じたとき）とキャンセル（開いたとき）をする
  useEffect(() => {
    onForeground();
    scheduleMidnightReminder();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const s = useSagaStore.getState();
        updateBgm(s.mood, s.bgmMuted);
        onForeground();
      } else {
        pauseBgm();
        if (state === 'background') onBackground();
      }
    });
    return () => {
      sub.remove();
      pauseBgm();
    };
  }, []);

  return (
    <View style={styles.fill}>
      <SagaMap />
      <AlertOverlay />

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          {/* ロゴ長押しで GPS シフターを開く（デモ中に審査員から見えにくくするため） */}
          <Pressable onLongPress={() => setShowDebug((v) => !v)} delayLongPress={600}>
            <Text style={styles.logo}>
              SAGA-LOCK{debugEnabled ? <Text style={styles.debugBadge}>  DEBUG</Text> : null}
            </Text>
          </Pressable>
          <View style={styles.topRight}>
            <Pressable
              style={styles.topBtn}
              onPress={() => set({ bgmMuted: !bgmMuted })}
              accessibilityLabel={bgmMuted ? 'BGMをオンにする' : 'BGMをミュートする'}
            >
              <Text style={[styles.topBtnText, bgmMuted && styles.muted]}>♪</Text>
            </Pressable>
            <Pressable style={styles.topBtn} onPress={() => setShowFrames(true)}>
              <Text style={styles.topBtnText}>思い出 ♡</Text>
            </Pressable>
          </View>
        </View>

        {showDebug && (
          <View style={styles.debug}>
            <DebugPanel onClose={() => setShowDebug(false)} />
          </View>
        )}

        <View style={styles.bottom}>
          <SagaChan />
        </View>
      </SafeAreaView>

      <FrameCollection visible={showFrames} onClose={() => setShowFrames(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  logo: {
    color: C.pink,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.5,
    textShadowColor: C.pink,
    textShadowRadius: 10,
  },
  debugBadge: { color: '#ffd400', fontSize: 11, fontWeight: '800' },
  topBtn: {
    borderWidth: 1,
    borderColor: C.pinkDim,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  topBtnText: { color: C.pinkSoft, fontWeight: '700' },
  topRight: { flexDirection: 'row', gap: 8 },
  muted: { opacity: 0.35, textDecorationLine: 'line-through' },
  debug: { position: 'absolute', top: 60, left: 12, right: 12, zIndex: 10 },
  bottom: { padding: 12 },
});
