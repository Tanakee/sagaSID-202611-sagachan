import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { requestNotificationPermission } from '../effects';
import { requestLocationPermissions, startTracking } from '../location/tracking';
import { useSagaStore } from '../store/useSagaStore';
import { C } from '../theme';

export function Onboarding() {
  const set = useSagaStore((s) => s.set);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      const perm = await requestLocationPermissions();
      await requestNotificationPermission();
      if (perm === 'denied') {
        setMessage('位置情報がないと、あなたのこと見守れないよ……設定アプリから許可して？（GPSシフターだけでも遊べます）');
      } else {
        await startTracking();
        if (perm === 'foreground-only') {
          setMessage('「常に許可」じゃないと、アプリを閉じてる間は見えないんだけど……あとで設定から変えてね。');
        }
      }
    } catch (e) {
      setMessage(`エラー: ${(e as Error).message}`);
    } finally {
      setBusy(false);
      set({ onboarded: true, line: '付き合ってくれてありがと。これからずっと、見てるからね。' });
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.logo}>SAGA-LOCK</Text>
      <Text style={styles.copy}>逃がさない。佐賀から、私から。</Text>
      <View style={styles.card}>
        <Text style={styles.body}>
          佐賀ちゃんは、あなたの位置情報をずっと見ています。{'\n'}
          福岡の県境に近づくと病んで、越えると怒ります。{'\n'}
          佐賀の「思い出の場所」で一緒に思い出を作ると機嫌が直ります。
        </Text>
        <Text style={styles.note}>
          位置情報は「常に許可」を選ぶと、アプリを閉じていても県境を越えたときに通知が届きます。位置情報は端末の外へ送信しません。
        </Text>
      </View>
      {message && <Text style={styles.message}>{message}</Text>}
      <Pressable style={[styles.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={start}>
        <Text style={styles.btnText}>佐賀ちゃんと付き合う</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center', gap: 16 },
  logo: { color: C.pink, fontSize: 40, fontWeight: '900', letterSpacing: 2, textAlign: 'center' },
  copy: { color: C.pinkSoft, fontSize: 15, textAlign: 'center' },
  card: { borderColor: C.panelBorder, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10, backgroundColor: '#12060d' },
  body: { color: C.text, fontSize: 15, lineHeight: 24 },
  note: { color: C.textDim, fontSize: 12, lineHeight: 18 },
  message: { color: C.pinkSoft, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  btn: { backgroundColor: C.pink, borderRadius: 999, paddingVertical: 16, alignItems: 'center' },
  btnText: { color: '#1a0010', fontSize: 17, fontWeight: '900' },
});
