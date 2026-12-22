import { Link } from 'react-router-dom';
import { Settings as SettingsIcon } from 'lucide-react';
import type { CalendarStatus } from '../../types/outreach';
import { useAuth } from '../../hooks/useAuth';
import { getFirstName } from '../../utils/auth';

interface DashboardContextStripProps {
  historyTotal: number | null;
  calendarStatus: CalendarStatus | null;
  backendReachable: boolean | null;
  hasThread: boolean;
  onNewChat: () => void;
}

export default function DashboardContextStrip({
  historyTotal,
  calendarStatus,
  backendReachable,
  hasThread,
  onNewChat,
}: DashboardContextStripProps) {
  const calendarLabel =
    calendarStatus === null
      ? 'Unavailable'
      : calendarStatus.connected
        ? 'Connected'
        : 'Not connected';

  const { user } = useAuth();
  const label = user ? `${getFirstName(user.name)}'s Outreach Chat` : 'Outreach Chat';

  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs text-slate-500">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-800">{label}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">
          {historyTotal !== null ? `${historyTotal} emails in history` : 'Backend offline'}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Calendar:{' '}
          <span className={calendarStatus?.connected ? 'font-medium text-emerald-700' : 'text-slate-600'}>
            {calendarLabel}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-3">
        {backendReachable === false && (
          <Link to="/settings" className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700">
            <SettingsIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Set Backend URL</span>
          </Link>
        )}
        {hasThread && (
          <button type="button" onClick={onNewChat} className="font-medium text-slate-500 hover:text-slate-800">
            New Chat
          </button>
        )}
      </div>
    </div>
  );
}
