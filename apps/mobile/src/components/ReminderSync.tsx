import { useEffect } from 'react';
import { useActivePlan, useReminders } from '../api/hooks';
import { syncReminders } from '../lib/notifications';
import { useSettings } from '../store/settings';

/** Keeps local notifications in sync with server settings, the plan's workout days and the app language. */
export function ReminderSync() {
  const reminders = useReminders();
  const plan = useActivePlan();
  const language = useSettings((s) => s.language);
  const days = plan.data?.content.weekTemplate.map((d) => d.dayOfWeek).join(',') ?? '';

  useEffect(() => {
    if (!reminders.data || !plan.isFetched) return;
    const weekdays = days ? days.split(',').map(Number) : [];
    void syncReminders(reminders.data, weekdays).catch(() => undefined);
  }, [reminders.data, plan.isFetched, days, language]);

  return null;
}
