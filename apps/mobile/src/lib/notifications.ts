import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Reminders } from '../api/types';
import i18n from '../i18n';

const CHANNEL = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

const hm = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return { hour: h, minute: m };
};

function daily(title: string, body: string, time: string) {
  return Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...hm(time), channelId: CHANNEL },
  });
}

/** Times between start and end every `interval` minutes (max 12 to stay under iOS' 64 limit). */
export function waterTimes(start: string, end: string, interval: number): string[] {
  const s = hm(start);
  const e = hm(end);
  const from = s.hour * 60 + s.minute;
  const to = e.hour * 60 + e.minute;
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 12; m += Math.max(30, interval)) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return out;
}

/**
 * Re-schedules every local reminder from the server-stored settings, in the app language.
 * Notification text never contains health data.
 */
export async function syncReminders(r: Reminders, plannedWeekdays: number[] = []): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!r.enabled) return;
  if (!(await ensurePermission())) return;
  const t = i18n.t.bind(i18n);

  if (r.workoutTime) {
    if (plannedWeekdays.length > 0 && plannedWeekdays.length < 7) {
      // Only on workout days. Expo weekday: 1 = Sunday ... 7 = Saturday; ours: 1 = Monday ... 7 = Sunday.
      for (const d of plannedWeekdays) {
        await Notifications.scheduleNotificationAsync({
          content: { title: t('notif.workoutTitle'), body: t('notif.workoutBody') },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: (d % 7) + 1, ...hm(r.workoutTime), channelId: CHANNEL },
        });
      }
    } else await daily(t('notif.workoutTitle'), t('notif.workoutBody'), r.workoutTime);
  }
  for (const m of r.mealTimes.slice(0, 6)) await daily(t('notif.mealTitle'), t('notif.mealBody'), m);
  if (r.waterEnabled) {
    for (const time of waterTimes(r.waterStart, r.waterEnd, r.waterIntervalMin)) await daily(t('notif.waterTitle'), t('notif.waterBody'), time);
  }
  if (r.weighInEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: { title: t('notif.weighTitle'), body: t('notif.weighBody') },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: (r.weighInDay % 7) + 1, ...hm(r.weighInTime), channelId: CHANNEL },
    });
  }
}

export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync();
}
