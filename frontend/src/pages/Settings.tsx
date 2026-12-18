import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Cpu,
  Globe,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import { useNotification } from '../hooks/useNotification';
import {
  DEFAULT_API_BASE_URL,
  getApiBaseUrl,
  outreachApi,
  resetApiBaseUrl,
  setApiBaseUrl,
} from '../services/api';
import type { CalendarStatus } from '../types/outreach';

const BACKEND_ENDPOINTS = [
  'POST /generate-email',
  'POST /generate-batch',
  'GET /history?skip=0&limit=20',
  'GET /calendar/status',
  'GET /calendar/connect',
  'GET /calendar/calendars',
  'GET /calendar/tools',
  'POST /calendar/create-event',
];

export default function Settings() {
  const { notify } = useNotification();
  const [isChecking, setIsChecking] = useState(true);
  const [reachable, setReachable] = useState(false);
  const [corsIssue, setCorsIssue] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | null>(null);
  const [backendUrlInput, setBackendUrlInput] = useState<string>(() => getApiBaseUrl());
  const [activeBackendUrl, setActiveBackendUrl] = useState<string>(() => getApiBaseUrl());
  const [urlError, setUrlError] = useState<string | null>(null);

  const checkConnections = useCallback(async (showToast = false, checkedUrl?: string) => {
    setIsChecking(true);
    setConnectionError(null);

    const targetUrl = checkedUrl ?? getApiBaseUrl();
    const result = await outreachApi.checkBackendConnection();
    setReachable(result.reachable);
    setCorsIssue(result.corsIssue);
    setCalendarStatus(result.calendarStatus ?? null);
    setConnectionError(result.errorMessage ?? null);
    setIsChecking(false);

    if (showToast) {
      if (result.reachable) {
        notify({
          type: 'success',
          title: 'Backend connected',
          message: `Successfully connected to ${targetUrl}.`,
        });
      } else {
        notify({
          type: 'error',
          title: 'Backend unreachable',
          message: result.errorMessage || 'Could not reach the FastAPI backend.',
        });
      }
    }
  }, [notify]);

  useEffect(() => {
    void checkConnections(false);
  }, [checkConnections]);

  function handleSaveBackendUrl(e: FormEvent) {
    e.preventDefault();
    setUrlError(null);
    const trimmed = backendUrlInput.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setUrlError('Enter a valid URL starting with http:// or https://');
      return;
    }

    const saved = setApiBaseUrl(trimmed);
    setBackendUrlInput(saved);
    setActiveBackendUrl(saved);
    void checkConnections(true, saved);
  }

  function handleResetBackendUrl() {
    setUrlError(null);
    const defaultUrl = resetApiBaseUrl();
    setBackendUrlInput(defaultUrl);
    setActiveBackendUrl(defaultUrl);
    void checkConnections(true, defaultUrl);
  }

  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            Workspace & Integration Settings
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Configure your deployed FastAPI backend URL, test reachability, and inspect AI provider and Google Calendar status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void checkConnections(true)}
          disabled={isChecking}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 text-slate-500 ${isChecking ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Test Connection</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Backend & API Connection Status */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <Server className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Backend Connection Status
              </h3>
            </div>

            {isChecking ? (
              <span className="text-xs font-medium text-slate-500">Checking...</span>
            ) : reachable ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Connected</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <span>Disconnected</span>
              </span>
            )}
          </div>

          <form onSubmit={handleSaveBackendUrl} className="space-y-3">
            <div>
              <label
                htmlFor="backend-base-url"
                className="block text-sm font-medium text-slate-700"
              >
                FastAPI Backend URL
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  id="backend-base-url"
                  type="url"
                  value={backendUrlInput}
                  onChange={(e) => {
                    setBackendUrlInput(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  placeholder="https://your-fastapi-backend.example.com"
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                <button
                  type="submit"
                  disabled={isChecking}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save & Test</span>
                </button>
              </div>
              {urlError && (
                <p className="mt-1 text-xs text-red-600">{urlError}</p>
              )}
              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Default: <span className="font-mono">{DEFAULT_API_BASE_URL}</span>
                </span>
                {activeBackendUrl !== DEFAULT_API_BASE_URL && (
                  <button
                    type="button"
                    onClick={handleResetBackendUrl}
                    className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset to default</span>
                  </button>
                )}
              </div>
            </div>
          </form>

          <dl className="space-y-2.5 border-t border-slate-100 pt-3 text-sm">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Active Base URL</dt>
              <dd className="font-mono text-xs text-slate-900 break-all">
                {activeBackendUrl}
              </dd>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Environment Variable</dt>
              <dd className="font-mono text-xs text-slate-700">VITE_API_BASE_URL</dd>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Transport Layer</dt>
              <dd className="text-slate-900">Axios HTTP Client</dd>
            </div>
          </dl>

          {connectionError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-xs text-red-900 space-y-1.5"
            >
              <p className="font-semibold">Connection Diagnostic</p>
              <p>{connectionError}</p>
              {corsIssue && (
                <p className="text-red-800">
                  Once your FastAPI backend is deployed or running, ensure FastAPI <span className="font-mono">CORSMiddleware</span> permits requests from <span className="font-mono">{window.location.origin}</span>.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Google Calendar Status */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Google Calendar Integration
              </h3>
            </div>

            {calendarStatus?.connected ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Connected</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <Unplug className="h-4 w-4" aria-hidden="true" />
                <span>{calendarStatus === null ? 'Unavailable' : 'Not Connected'}</span>
              </span>
            )}
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">OAuth Flow</dt>
              <dd className="text-slate-900">Backend-managed Google OAuth & MCP</dd>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Connected Account</dt>
              <dd className="text-slate-900">
                {calendarStatus?.connected
                  ? calendarStatus.email || 'Authorized'
                  : 'Not linked'}
              </dd>
            </div>
          </dl>

          <div className="pt-1">
            <Link
              to="/calendar"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Calendar className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <span>Open Google Calendar Settings</span>
            </Link>
          </div>
        </section>

        {/* AI Provider Information */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Cpu className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              AI Provider Architecture
            </h3>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Primary Provider</dt>
              <dd className="font-medium text-slate-900">Google Gemini</dd>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Fallback Provider</dt>
              <dd className="font-medium text-slate-900">Groq</dd>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Credential Handling</dt>
              <dd className="inline-flex items-center gap-1.5 text-slate-700">
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Secured server-side on FastAPI</span>
              </dd>
            </div>
          </dl>

          <p className="text-xs text-slate-500 leading-relaxed">
            The backend routes generation requests to Gemini first and automatically falls back to Groq if the primary provider is unavailable. Individual generation provider and model names are tracked per record in Email History.
          </p>
        </section>

        {/* Application Information & API Endpoints */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Globe className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              Application & API Endpoints
            </h3>
          </div>

          <dl className="space-y-2.5 text-sm">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Application</dt>
              <dd className="font-medium text-slate-900">Cold Outreach Personaliser</dd>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-slate-500">Browser Timezone</dt>
              <dd className="font-mono text-xs text-slate-700">{localTimezone}</dd>
            </div>
          </dl>

          <div className="border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Integrated FastAPI Routes
            </p>
            <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {BACKEND_ENDPOINTS.map((endpoint) => (
                <li
                  key={endpoint}
                  className="font-mono text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5 truncate"
                >
                  {endpoint}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
