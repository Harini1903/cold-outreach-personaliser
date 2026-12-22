import { useCallback, useEffect, useState } from 'react';
import { outreachApi } from '../services/api';
import type { CalendarStatus } from '../types/outreach';

export function useDashboardMeta() {
  const [historyTotal, setHistoryTotal] = useState<number | null>(null);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null);

  const refreshMeta = useCallback(async () => {
    const [historyRes, calendarRes] = await Promise.allSettled([
      outreachApi.getHistory(0, 20),
      outreachApi.getCalendarStatus(),
    ]);

    if (historyRes.status === 'fulfilled') {
      setHistoryTotal(historyRes.value.total);
      setBackendReachable(true);
    } else {
      setHistoryTotal(null);
      setBackendReachable(false);
    }

    if (calendarRes.status === 'fulfilled') {
      setCalendarStatus(calendarRes.value);
      setBackendReachable(true);
    } else {
      setCalendarStatus(null);
    }
  }, []);

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  return {
    historyTotal,
    calendarStatus,
    backendReachable,
    setBackendReachable,
    refreshMeta,
  };
}
