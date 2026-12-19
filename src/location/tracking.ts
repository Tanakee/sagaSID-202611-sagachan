import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { handlePosition } from '../logic/engine';
import { ensureHydrated } from '../store/useSagaStore';

export const LOCATION_TASK = 'saga-lock-location';

/**
 * バックグラウンドの位置更新を受け取るタスク。
 * アプリを閉じていても（スワイプで終了していなければ）ここが呼ばれる。
 * index.ts で読み込み、グローバルスコープで定義しておく必要がある。
 */
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.warn('location task error', error.message);
    return;
  }
  const latest = data?.locations?.at(-1);
  if (!latest) return;
  await ensureHydrated();
  handlePosition([latest.coords.longitude, latest.coords.latitude], 'gps');
});

export type PermissionResult = 'always' | 'foreground-only' | 'denied';

export async function requestLocationPermissions(): Promise<PermissionResult> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'denied';
  const bg = await Location.requestBackgroundPermissionsAsync();
  return bg.status === 'granted' ? 'always' : 'foreground-only';
}

export async function startTracking() {
  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
  if (started) return;
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    // 電池対策：200m 動くごとに1回
    distanceInterval: 200,
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.Other,
    foregroundService: {
      notificationTitle: '佐賀ちゃんが見てるよ',
      notificationBody: 'あなたの位置、ずっと見守ってるからね。',
    },
  });
  // 起動直後の現在地をすぐ反映
  const now = await Location.getLastKnownPositionAsync().catch(() => null);
  if (now) handlePosition([now.coords.longitude, now.coords.latitude], 'gps');
}

export async function stopTracking() {
  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
  if (started) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
}
