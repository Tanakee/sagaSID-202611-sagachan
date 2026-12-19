import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

type Sound = 'alarm' | 'yami' | 'dere';

const sources: Record<Sound, number> = {
  alarm: require('../assets/sounds/alarm.wav'),
  yami: require('../assets/sounds/yami.wav'),
  dere: require('../assets/sounds/dere.wav'),
};

const players: Partial<Record<Sound, AudioPlayer>> = {};

export async function setupEffects() {
  try {
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch {}
  // アプリを開いている間はアプリ内演出を出すので、通知バナーは出さない
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export const isForeground = () => AppState.currentState === 'active';

export function playSound(name: Sound) {
  if (!isForeground()) return;
  try {
    const p = (players[name] ??= createAudioPlayer(sources[name]));
    p.seekTo(0);
    p.play();
  } catch (e) {
    console.warn('sound failed', e);
  }
}

export function buzz(kind: 'warning' | 'error' | 'success') {
  const map = {
    warning: Haptics.NotificationFeedbackType.Warning,
    error: Haptics.NotificationFeedbackType.Error,
    success: Haptics.NotificationFeedbackType.Success,
  } as const;
  Haptics.notificationAsync(map[kind]).catch(() => {});
}

/** ローカル通知を即時に出す（サーバー不要） */
export async function notify(title: string, body: string) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: 'default' },
      trigger: null,
    });
  } catch (e) {
    console.warn('notify failed', e);
  }
}

export async function requestNotificationPermission() {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}
