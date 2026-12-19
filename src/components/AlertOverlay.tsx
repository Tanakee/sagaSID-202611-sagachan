import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { useSagaStore } from '../store/useSagaStore';
import { C } from '../theme';

/** 病み：紫のにじみ / 激怒：赤い点滅＋浮気検知バナー */
export function AlertOverlay() {
  const mood = useSagaStore((s) => s.mood);
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    v.stopAnimation();
    v.setValue(0);
    if (mood === 'gekido' || mood === 'yami') {
      const d = mood === 'gekido' ? 350 : 1600;
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: d, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: d, useNativeDriver: true }),
        ]),
      ).start();
    }
  }, [mood, v]);

  if (mood !== 'gekido' && mood !== 'yami') return null;
  const color = mood === 'gekido' ? C.red : '#5a3cff';
  const max = mood === 'gekido' ? 0.38 : 0.2;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.04, max] }) },
        ]}
      />
      {mood === 'gekido' && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>⚠ 浮気検知 ⚠ 福岡への逃亡を確認</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: '42%',
    left: 0,
    right: 0,
    backgroundColor: C.red,
    paddingVertical: 10,
    transform: [{ rotate: '-4deg' }],
  },
  bannerText: { color: '#fff', fontWeight: '900', fontSize: 18, textAlign: 'center', letterSpacing: 1 },
});
