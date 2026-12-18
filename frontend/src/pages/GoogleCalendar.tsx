import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
  Unplug,
  Wrench,
} from 'lucide-react';
import LoadingSpinner, { CardSkeleton } from '../components/Loading';
import ProtectedContent from '../components/ProtectedContent';
import { useNotification } from '../hooks/useNotification';
import { ApiClientError, outreachApi } from '../services/api';
import type {
  CalendarInfo,
  CalendarStatus,
  CalendarTool,
  CreateEventResult,
  EmailHistoryItem,
} from '../types/outreach';
import { formatDateTime, toLocalIsoWithOffset } from '../utils/emailParser';

interface LocationPrefillState {
  emailHistoryId?: number | string | null;
  prospectName?: string;
  company?: string;
  subject?: string;
}

function getDefaultFollowUpDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 3);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function GoogleCalendar() {
  const location = useLocation();
  const { notify } = useNotification();
  const prefill = (location.state as LocationPrefillState | null) ?? null;

  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [calendars, setCalendars] = useState<CalendarInfo[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>('');
  const [tools, setTools] = useState<CalendarTool[]>([]);
  const [historyOptions, setHistoryOptions] = useState<EmailHistoryItem[]>([]);

  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const [emailHistoryId, setEmailHistoryId] = useState<string>(
    prefill?.emailHistoryId !== undefined && prefill?.emailHistoryId !== null
      ? String(prefill.emailHistoryId)
      : ''
  );
  const [summary, setSummary] = useState<string>(
    prefill?.prospectName
      ? `Follow-up with ${prefill.prospectName}${prefill.company ? ` (${prefill.company})` : ''}`
      : ''
  );
  const [date, setDate] = useState<string>(getDefaultFollowUpDate);
  const [startTime, setStartTime] = useState<string>('10:00');
  const [endTime, setEndTime] = useState<string>('10:30');
  const [description, setDescription] = useState<string>(
    prefill?.subject
      ? `Follow-up regarding outreach email: "${prefill.subject}".`
      : 'Follow-up regarding the outreach email.'
  );

  const [scheduledHistoryIds, setScheduledHistoryIds] = useState<Set<string>>(
    () => new Set()
  );
  const [createdEvent, setCreatedEvent] = useState<CreateEventResult | null>(null);

  const hasAutoSelectedRef = useRef(
    prefill?.emailHistoryId !== undefined && prefill?.emailHistoryId !== null
  );

  const loadCalendarData = useCallback(async () => {
    setIsLoadingStatus(true);
    setStatusError(null);

    try {
      const [statusRes, historyRes] = await Promise.allSettled([
        outreachApi.getCalendarStatus(),
        outreachApi.getHistory(0, 20),
      ]);

      if (historyRes.status === 'fulfilled') {
        setHistoryOptions(historyRes.value.items);
        if (!hasAutoSelectedRef.current && historyRes.value.items.length > 0) {
          hasAutoSelectedRef.current = true;
          const first = historyRes.value.items[0];
          setEmailHistoryId(String(first.id));
          setSummary(
            `Follow-up with ${first.name}${first.company && first.company !== '—' ? ` (${first.company})` : ''}`
          );
          setDescription(
            `Follow-up regarding outreach email: "${first.subject}".`
          );
        }
      }

      if (statusRes.status === 'fulfilled') {
        setStatus(statusRes.value);
        if (statusRes.value.connected) {
          const [calsRes, toolsRes] = await Promise.allSettled([
            outreachApi.getCalendars(),
            outreachApi.getCalendarTools(),
          ]);

          if (calsRes.status === 'fulfilled') {
            setCalendars(calsRes.value);
            const primary =
              calsRes.value.find((c) => c.primary) ?? calsRes.value[0];
            if (primary) {
              setSelectedCalendarId(primary.id);
            }
          }

          if (toolsRes.status === 'fulfilled') {
            setTools(toolsRes.value);
          }
        } else {
          setCalendars([]);
          setTools([]);
        }
      } else {
        const err = statusRes.reason;
        setStatus(null);
        setStatusError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to check Google Calendar connection status.'
        );
      }
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadCalendarData();
  }, [loadCalendarData]);

  async function handleConnectCalendar() {
    setIsConnecting(true);
    setStatusError(null);
    try {
      const authUrl = await outreachApi.getCalendarConnectUrl();
      window.location.assign(authUrl);
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to initiate Google Calendar authorization.';
      setStatusError(message);
      notify({
        type: 'error',
        title: 'Calendar connection failed',
        message,
      });
      setIsConnecting(false);
    }
  }

  function handleSelectHistoryRecord(selectedId: string) {
    setEmailHistoryId(selectedId);
    setScheduleError(null);
    setCreatedEvent(null);

    const record = historyOptions.find((item) => String(item.id) === selectedId);
    if (record) {
      setSummary(
        `Follow-up with ${record.name}${record.company && record.company !== '—' ? ` (${record.company})` : ''}`
      );
      setDescription(
        `Follow-up regarding outreach email: "${record.subject}".`
      );
    }
  }

  async function handleScheduleSubmit(e: FormEvent) {
    e.preventDefault();
    setScheduleError(null);

    const parsedId = Number(emailHistoryId);
    if (!emailHistoryId.trim() || !Number.isInteger(parsedId) || parsedId <= 0) {
      setScheduleError('Please select or enter a valid numeric Email History ID.');
      return;
    }

    if (scheduledHistoryIds.has(String(parsedId))) {
      setScheduleError(
        `A follow-up event for Email History #${parsedId} has already been scheduled.`
      );
      return;
    }

    if (!summary.trim()) {
      setScheduleError('Event title is required.');
      return;
    }

    if (!date || !startTime || !endTime) {
      setScheduleError('Date, start time, and end time are required.');
      return;
    }

    if (endTime <= startTime) {
      setScheduleError('End time must be later than start time.');
      return;
    }

    setIsScheduling(true);

    try {
      const payload = {
        summary: summary.trim(),
        email_history_id: parsedId,
        startTime: toLocalIsoWithOffset(date, startTime),
        endTime: toLocalIsoWithOffset(date, endTime),
        description: description.trim() || 'Follow-up regarding the outreach email.',
      };

      const eventResult = await outreachApi.createCalendarEvent(payload);
      setCreatedEvent(eventResult);
      setScheduledHistoryIds((prev) => new Set(prev).add(String(parsedId)));

      notify({
        type: 'success',
        title: 'Follow-up scheduled',
        message: `"${eventResult.summary}" added to Google Calendar.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.isConflict) {
        setScheduledHistoryIds((prev) => new Set(prev).add(String(parsedId)));
        setScheduleError(error.message);
        notify({
          type: 'warning',
          title: 'Follow-up already scheduled',
          message: error.message,
        });
      } else {
        const message =
          error instanceof ApiClientError
            ? error.message
            : 'Unable to create calendar event. Please try again.';
        setScheduleError(message);
        notify({
          type: 'error',
          title: 'Scheduling failed',
          message,
        });
      }
    } finally {
      setIsScheduling(false);
    }
  }

  const isAlreadyScheduled =
    Boolean(emailHistoryId.trim()) && scheduledHistoryIds.has(emailHistoryId.trim());

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            Google Calendar Integration
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Connect your Google Calendar account, inspect available calendars and MCP tools, and schedule prospect follow-up events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCalendarData()}
          disabled={isLoadingStatus}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 text-slate-500 ${isLoadingStatus ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Section A & B: Connection Status & OAuth Connect */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                status?.connected
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              {status?.connected ? (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Unplug className="h-5 w-5" aria-hidden="true" />
              )}
            </span>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Connection Status:
                </h3>
                <span
                  className={`text-sm font-semibold ${
                    status?.connected
                      ? 'text-emerald-700'
                      : status === null
                        ? 'text-slate-600'
                        : 'text-amber-700'
                  }`}
                >
                  {isLoadingStatus
                    ? 'Checking...'
                    : status?.connected
                      ? 'Connected'
                      : 'Not Connected'}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {status?.connected
                  ? status.email
                    ? `Authorized Google account: ${status.email}`
                    : 'Google Calendar OAuth is active and ready to schedule follow-ups.'
                  : 'Connect your Google Calendar via OAuth to view calendars and schedule follow-up meetings.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleConnectCalendar()}
              disabled={isConnecting || isLoadingStatus}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {isConnecting
                  ? 'Redirecting...'
                  : status?.connected
                    ? 'Reconnect Google Calendar'
                    : 'Connect Google Calendar'}
              </span>
            </button>
          </div>
        </div>

        {statusError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{statusError}</span>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Section D: Schedule Follow-up Form */}
        <div className="lg:col-span-7 space-y-6">
          <ProtectedContent
            isReady={Boolean(status?.connected)}
            isLoading={isLoadingStatus}
            fallback={<CardSkeleton lines={6} />}
            title="Connect Google Calendar to Schedule Follow-ups"
            description="Authorize Google Calendar access above to schedule follow-up meetings linked directly to your outreach email history."
            actionLabel="Connect Google Calendar"
            onAction={() => void handleConnectCalendar()}
          >
            <form
              onSubmit={handleScheduleSubmit}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5"
            >
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <CalendarPlus className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Schedule Follow-up Meeting
                </h3>
              </div>

              {scheduleError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-sm text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{scheduleError}</span>
                </div>
              )}

              {/* Email History Record Selector */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="history-select"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Outreach Email Record
                  </label>
                  <select
                    id="history-select"
                    value={
                      historyOptions.some((h) => String(h.id) === emailHistoryId)
                        ? emailHistoryId
                        : ''
                    }
                    onChange={(e) => handleSelectHistoryRecord(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="">
                      {historyOptions.length > 0
                        ? 'Select from recent history...'
                        : 'No history records loaded'}
                    </option>
                    {historyOptions.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        #{item.id} — {item.name} ({item.company})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="email-history-id"
                    className="block text-sm font-medium text-slate-700"
                  >
                    History ID <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="email-history-id"
                    type="number"
                    min={1}
                    value={emailHistoryId}
                    onChange={(e) => {
                      setEmailHistoryId(e.target.value);
                      setScheduleError(null);
                      setCreatedEvent(null);
                    }}
                    placeholder="e.g. 1"
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              {/* Event Title */}
              <div>
                <label
                  htmlFor="event-summary"
                  className="block text-sm font-medium text-slate-700"
                >
                  Event Title <span className="text-red-600">*</span>
                </label>
                <input
                  id="event-summary"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Follow-up with Prospect"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              {/* Date & Time Range */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="event-date"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Date <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="event-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-start"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Start Time <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="event-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-end"
                    className="block text-sm font-medium text-slate-700"
                  >
                    End Time <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="event-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="event-description"
                  className="block text-sm font-medium text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="event-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Follow-up regarding the outreach email."
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              {isAlreadyScheduled && !createdEvent && (
                <p className="text-xs font-medium text-amber-700">
                  A follow-up has already been scheduled for History ID #{emailHistoryId}. Select another record to schedule a new event.
                </p>
              )}

              <div className="flex justify-end border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  disabled={isScheduling || isAlreadyScheduled}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {isScheduling ? (
                    <LoadingSpinner label="Scheduling..." size="sm" />
                  ) : (
                    <>
                      <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
                      <span>Schedule Follow-up</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </ProtectedContent>

          {/* Scheduled Confirmation Card */}
          {createdEvent && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="font-display text-base font-semibold text-emerald-950">
                    Follow-up Event Confirmed
                  </h4>
                  <p className="mt-1 text-sm font-medium text-emerald-900">
                    {createdEvent.summary}
                  </p>
                  <p className="mt-1 text-xs text-emerald-800 tabular-nums">
                    Start: {formatDateTime(createdEvent.startTime)} · End:{' '}
                    {formatDateTime(createdEvent.endTime)}
                  </p>
                  {createdEvent.htmlLink && (
                    <p className="mt-2 text-xs text-emerald-800 break-all">
                      Event Link: {createdEvent.htmlLink}
                    </p>
                  )}
                </div>
              </div>

              {createdEvent.htmlLink && (
                <div className="flex justify-end">
                  <a
                    href={createdEvent.htmlLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                  >
                    <span>Open Google Calendar</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Section C: Available Calendars & MCP Tools */}
        <aside className="lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <CalendarIcon className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Available Calendars
              </h3>
            </div>

            {isLoadingStatus ? (
              <div className="mt-4 space-y-2.5">
                <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              </div>
            ) : !status?.connected ? (
              <p className="mt-4 text-sm text-slate-500">
                Connect your Google Calendar account to list available calendars.
              </p>
            ) : calendars.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No calendars returned by the connected account.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {calendars.map((cal) => {
                  const isSelected = selectedCalendarId === cal.id;
                  return (
                    <li key={cal.id} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setSelectedCalendarId(cal.id)}
                        className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-blue-300 bg-blue-50/50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {cal.summary}
                          </span>
                          {cal.primary && (
                            <span className="text-xs font-medium text-blue-700 shrink-0">
                              Primary
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {cal.timeZone || 'Default timezone'}
                          {cal.accessRole ? ` · ${cal.accessRole}` : ''}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Wrench className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Calendar MCP Tools
              </h3>
            </div>

            {isLoadingStatus ? (
              <div className="mt-4 space-y-2.5">
                <div className="h-9 rounded-lg bg-slate-100 animate-pulse" />
                <div className="h-9 rounded-lg bg-slate-100 animate-pulse" />
              </div>
            ) : !status?.connected ? (
              <p className="mt-4 text-sm text-slate-500">
                Available Calendar MCP tools will appear once connected.
              </p>
            ) : tools.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No MCP tools reported by the backend.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {tools.map((tool) => (
                  <li key={tool.name} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="font-mono text-xs font-medium text-slate-900">
                      {tool.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
                      {tool.description}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
