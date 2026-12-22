import axios, { AxiosError, type AxiosProgressEvent } from 'axios';
import type {
  CalendarInfo,
  CalendarStatus,
  CalendarTool,
  CreateEventPayload,
  CreateEventResult,
  GenerateEmailPayload,
  GenerateEmailResult,
  HistoryResponse,
} from '../types/outreach';
import { getAccessToken } from '../lib/supabase';
import { normalizeHistoryRecord, parseGeneratedEmail } from '../utils/emailParser';

const API_URL_STORAGE_KEY = 'cold_outreach_api_base_url';

export const DEFAULT_API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  try {
    const saved = window.localStorage.getItem(API_URL_STORAGE_KEY);
    if (saved && /^https?:\/\/.+/i.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_API_BASE_URL;
}

export const API_BASE_URL = getApiBaseUrl();

export class ApiClientError extends Error {
  status?: number;
  isNetworkOrCors: boolean;
  isTimeout: boolean;
  isConflict: boolean;

  constructor(
    message: string,
    options?: {
      status?: number;
      isNetworkOrCors?: boolean;
      isTimeout?: boolean;
      isConflict?: boolean;
    }
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = options?.status;
    this.isNetworkOrCors = Boolean(options?.isNetworkOrCors);
    this.isTimeout = Boolean(options?.isTimeout);
    this.isConflict = Boolean(options?.isConflict);
  }
}

const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function setApiBaseUrl(url: string): string {
  const normalized = url.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/.+/i.test(normalized)) {
    throw new ApiClientError('Backend URL must start with http:// or https://');
  }
  try {
    window.localStorage.setItem(API_URL_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage access errors
  }
  apiClient.defaults.baseURL = normalized;
  return normalized;
}

export function resetApiBaseUrl(): string {
  try {
    window.localStorage.removeItem(API_URL_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  apiClient.defaults.baseURL = DEFAULT_API_BASE_URL;
  return DEFAULT_API_BASE_URL;
}

async function extractErrorMessage(error: AxiosError): Promise<ApiClientError> {
  if (error.code === 'ECONNABORTED' || error.message.toLowerCase().includes('timeout')) {
    return new ApiClientError(
      'The backend took too long to respond. Please try again in a moment.',
      { isTimeout: true }
    );
  }

  // No HTTP response usually indicates either the backend is offline or CORS blocked the browser request.
  if (!error.response) {
    const activeUrl = apiClient.defaults.baseURL || DEFAULT_API_BASE_URL;
    return new ApiClientError(
      `Unable to reach the backend service at ${activeUrl}. Confirm the FastAPI server is deployed or running and CORS allows requests from this origin.`,
      { isNetworkOrCors: true }
    );
  }

  const { status, data } = error.response;
  let detailMessage = '';

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text) as { detail?: unknown; message?: string };
      detailMessage = formatDetail(parsed.detail ?? parsed.message);
    } catch {
      detailMessage = '';
    }
  } else if (data && typeof data === 'object') {
    const payload = data as { detail?: unknown; message?: string; error?: string };
    detailMessage = formatDetail(payload.detail ?? payload.message ?? payload.error);
  }

  const isConflict =
    status === 409 ||
    /already exists|already scheduled|duplicate|conflict/i.test(detailMessage);

  if (isConflict) {
    return new ApiClientError(
      detailMessage || 'A follow-up event has already been scheduled for this email record.',
      { status, isConflict: true }
    );
  }

  if (status === 400 || status === 422) {
    return new ApiClientError(
      detailMessage || 'Please review the submitted fields and try again.',
      { status }
    );
  }

  if (status === 401 || status === 403) {
    return new ApiClientError(
      detailMessage || 'Authorization is required to complete this action. Please verify your connection.',
      { status }
    );
  }

  if (status === 404) {
    return new ApiClientError(
      detailMessage || 'The requested resource was not found on the backend.',
      { status }
    );
  }

  if (status >= 500) {
    return new ApiClientError(
      detailMessage || 'The backend encountered an unexpected issue while processing your request.',
      { status }
    );
  }

  return new ApiClientError(
    detailMessage || 'The request could not be completed. Please try again.',
    { status }
  );
}

function formatDetail(detail: unknown): string {
  if (!detail) return '';
  if (typeof detail === 'string') {
    // Strip overly technical tracebacks if accidentally present
    if (detail.includes('Traceback') || detail.length > 260) {
      return '';
    }
    return detail;
  }
  if (Array.isArray(detail)) {
    const first = detail[0] as { msg?: string; loc?: unknown[] } | undefined;
    if (first?.msg) {
      const field = Array.isArray(first.loc) ? String(first.loc[first.loc.length - 1] ?? '') : '';
      return field ? `${field}: ${first.msg}` : first.msg;
    }
  }
  return '';
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const normalizedError = await extractErrorMessage(error);
    return Promise.reject(normalizedError);
  }
);

export const outreachApi = {
  async generateEmail(payload: GenerateEmailPayload): Promise<GenerateEmailResult> {
    const response = await apiClient.post<Record<string, unknown>>('/generate-email', payload, {
      timeout: 90000,
    });
    const data = response.data ?? {};
    const rawGenerated =
      typeof data.generated_email === 'string'
        ? data.generated_email
        : typeof data.email === 'string'
          ? data.email
          : '';

    const parsed = parseGeneratedEmail(
      rawGenerated,
      typeof data.subject === 'string' ? data.subject : undefined,
      typeof data.email_body === 'string'
        ? data.email_body
        : typeof data.body === 'string'
          ? data.body
          : undefined,
      typeof data.follow_up === 'string'
        ? data.follow_up
        : typeof data.follow_up_message === 'string'
          ? data.follow_up_message
          : undefined
    );

    const historyIdRaw = data.history_id ?? data.id ?? data.email_history_id ?? null;

    return {
      historyId:
        typeof historyIdRaw === 'number' || typeof historyIdRaw === 'string'
          ? historyIdRaw
          : null,
      aiProvider: String(data.ai_provider ?? data.provider ?? 'Gemini'),
      aiModel: String(data.ai_model ?? data.model ?? '—'),
      parsed,
    };
  },

  async generateBatch(
    file: File,
    onUploadProgress?: (percent: number) => void
  ): Promise<{ blob: Blob; filename: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<Blob>('/generate-batch', formData, {
      responseType: 'blob',
      timeout: 180000,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent: AxiosProgressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(Math.min(percent, 100));
        }
      },
    });

    const disposition = String(response.headers['content-disposition'] || '');
    const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
    const extractedName = filenameMatch?.[1]?.replace(/['"]/g, '').trim();
    const baseName = file.name.replace(/\.csv$/i, '');

    return {
      blob: response.data,
      filename: extractedName || `${baseName}_generated_outreach.csv`,
    };
  },

  async getHistory(skip = 0, limit = 20): Promise<HistoryResponse> {
    const response = await apiClient.get<unknown>('/history', {
      params: { skip, limit },
    });
    const payload = response.data;

    let rawItems: Record<string, unknown>[] = [];
    let total = 0;

    if (Array.isArray(payload)) {
      rawItems = payload as Record<string, unknown>[];
      total = rawItems.length === limit ? skip + limit + 1 : skip + rawItems.length;
    } else if (payload && typeof payload === 'object') {
      const obj = payload as Record<string, unknown>;
      const list = obj.items ?? obj.history ?? obj.records ?? obj.data ?? obj.results;
      if (Array.isArray(list)) {
        rawItems = list as Record<string, unknown>[];
      }
      if (typeof obj.total === 'number') {
        total = obj.total;
      } else if (typeof obj.count === 'number') {
        total = obj.count;
      } else {
        total = rawItems.length === limit ? skip + limit + 1 : skip + rawItems.length;
      }
    }

    const items = rawItems.map(normalizeHistoryRecord);
    const hasMore =
      items.length === limit && (total === 0 ? true : skip + items.length < total);

    return {
      items,
      total: Math.max(total, skip + items.length),
      skip,
      limit,
      hasMore,
    };
  },

  async getCalendarStatus(): Promise<CalendarStatus> {
    const response = await apiClient.get<Record<string, unknown>>('/calendar/status');
    const data = response.data ?? {};
    const connected = Boolean(
      data.connected ??
        data.is_connected ??
        data.authenticated ??
        (typeof data.status === 'string' && data.status.toLowerCase() === 'connected')
    );

    return {
      connected,
      email: typeof data.email === 'string' ? data.email : undefined,
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  },

  async getCalendarConnectUrl(): Promise<string> {
    const response = await apiClient.get<Record<string, unknown>>('/calendar/connect');
    const data = response.data ?? {};
    const url =
      (typeof data.authorization_url === 'string' && data.authorization_url) ||
      (typeof data.auth_url === 'string' && data.auth_url) ||
      (typeof data.url === 'string' && data.url) ||
      '';

    if (!url) {
      throw new ApiClientError(
        'The backend did not return a valid Google authorization URL.'
      );
    }

    return url;
  },

  async getCalendars(): Promise<CalendarInfo[]> {
    const response = await apiClient.get<unknown>('/calendar/calendars');
    const payload = response.data;
    const rawList = Array.isArray(payload)
      ? payload
      : payload && typeof payload === 'object'
        ? ((payload as Record<string, unknown>).calendars ??
            (payload as Record<string, unknown>).items ??
            [])
        : [];

    if (!Array.isArray(rawList)) return [];

    return rawList.map((cal: Record<string, unknown>, idx) => ({
      id: String(cal.id ?? idx),
      summary: String(cal.summary ?? cal.name ?? 'Unnamed Calendar'),
      primary: Boolean(cal.primary),
      timeZone: typeof cal.timeZone === 'string' ? cal.timeZone : undefined,
      accessRole: typeof cal.accessRole === 'string' ? cal.accessRole : undefined,
    }));
  },

  async getCalendarTools(): Promise<CalendarTool[]> {
    const response = await apiClient.get<unknown>('/calendar/tools');
    const payload = response.data;
    const rawList = Array.isArray(payload)
      ? payload
      : payload && typeof payload === 'object'
        ? ((payload as Record<string, unknown>).tools ??
            (payload as Record<string, unknown>).items ??
            [])
        : [];

    if (!Array.isArray(rawList)) return [];

    return rawList.map((tool: unknown) => {
      if (typeof tool === 'string') {
        return { name: tool, description: 'Google Calendar MCP tool' };
      }
      const obj = (tool ?? {}) as Record<string, unknown>;
      return {
        name: String(obj.name ?? obj.tool_name ?? 'Calendar Tool'),
        description: String(obj.description ?? 'Available via Calendar MCP integration'),
      };
    });
  },

  async createCalendarEvent(payload: CreateEventPayload): Promise<CreateEventResult> {
    const response = await apiClient.post<Record<string, unknown>>(
      '/calendar/create-event',
      payload
    );
    const data = response.data ?? {};
    const eventObj =
      data.event && typeof data.event === 'object'
        ? (data.event as Record<string, unknown>)
        : data;

    const htmlLink =
      (typeof eventObj.htmlLink === 'string' && eventObj.htmlLink) ||
      (typeof eventObj.html_link === 'string' && eventObj.html_link) ||
      (typeof eventObj.event_link === 'string' && eventObj.event_link) ||
      (typeof eventObj.link === 'string' && eventObj.link) ||
      (typeof data.htmlLink === 'string' && data.htmlLink) ||
      (typeof data.event_link === 'string' && data.event_link) ||
      undefined;

    return {
      id: typeof eventObj.id === 'string' ? eventObj.id : undefined,
      summary: String(eventObj.summary ?? payload.summary),
      startTime: String(eventObj.startTime ?? payload.startTime),
      endTime: String(eventObj.endTime ?? payload.endTime),
      htmlLink,
      status: typeof data.status === 'string' ? data.status : 'confirmed',
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  },

  async checkBackendConnection(): Promise<{
    reachable: boolean;
    corsIssue: boolean;
    calendarStatus?: CalendarStatus;
    errorMessage?: string;
  }> {
    try {
      const calendarStatus = await this.getCalendarStatus();
      return { reachable: true, corsIssue: false, calendarStatus };
    } catch (error) {
      if (error instanceof ApiClientError) {
        return {
          reachable: !error.isNetworkOrCors && !error.isTimeout,
          corsIssue: error.isNetworkOrCors,
          errorMessage: error.message,
        };
      }
      return {
        reachable: false,
        corsIssue: false,
        errorMessage: 'Unable to verify backend connection.',
      };
    }
  },
};
