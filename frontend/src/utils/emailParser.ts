import type { EmailHistoryItem, ParsedEmail } from '../types/outreach';

export const REQUIRED_CSV_COLUMNS = [
  'name',
  'job_title',
  'company',
  'profile_summary',
  'goal',
  'tone',
  'product_description',
  'sender_name',
  'sender_designation',
  'sender_company',
] as const;

/**
 * Parses backend `generated_email` text formatted with:
 * SUBJECT:
 * EMAIL_BODY:
 * FOLLOW_UP:
 */
export function parseGeneratedEmail(
  rawText?: string | null,
  fallbackSubject?: string | null,
  fallbackBody?: string | null,
  fallbackFollowUp?: string | null
): ParsedEmail {
  const raw = (rawText ?? '').replace(/\r\n/g, '\n').trim();

  if (!raw) {
    return {
      subject: (fallbackSubject ?? '').trim(),
      body: (fallbackBody ?? '').trim(),
      followUp: (fallbackFollowUp ?? '').trim(),
      raw: '',
    };
  }

  // Normalize optional markdown emphasis around section markers (e.g. **SUBJECT:**)
  const normalized = raw
    .replace(/^\s*\*{0,2}SUBJECT\s*:\*{0,2}\s*/gim, 'SUBJECT:\n')
    .replace(/^\s*\*{0,2}EMAIL_BODY\s*:\*{0,2}\s*/gim, '\nEMAIL_BODY:\n')
    .replace(/^\s*\*{0,2}FOLLOW_UP\s*:\*{0,2}\s*/gim, '\nFOLLOW_UP:\n');

  const subjectRegex = /SUBJECT:\s*([\s\S]*?)(?=\nEMAIL_BODY:|\nFOLLOW_UP:|$)/i;
  const bodyRegex = /EMAIL_BODY:\s*([\s\S]*?)(?=\nFOLLOW_UP:|$)/i;
  const followUpRegex = /FOLLOW_UP:\s*([\s\S]*)$/i;

  const subjectMatch = normalized.match(subjectRegex);
  const bodyMatch = normalized.match(bodyRegex);
  const followUpMatch = normalized.match(followUpRegex);

  const subject = (subjectMatch?.[1] ?? fallbackSubject ?? '').trim();
  const body = (bodyMatch?.[1] ?? fallbackBody ?? '').trim();
  const followUp = (followUpMatch?.[1] ?? fallbackFollowUp ?? '').trim();

  if (!subject && !body && !followUp) {
    return {
      subject: (fallbackSubject ?? '').trim(),
      body: raw,
      followUp: (fallbackFollowUp ?? '').trim(),
      raw,
    };
  }

  return {
    subject,
    body,
    followUp,
    raw,
  };
}

export function normalizeHistoryRecord(record: Record<string, unknown>): EmailHistoryItem {
  const rawEmail =
    stringOrEmpty(record.generated_email) ||
    stringOrEmpty(record.email_content) ||
    stringOrEmpty(record.content);

  const parsed = parseGeneratedEmail(
    rawEmail,
    stringOrEmpty(record.generated_subject) || stringOrEmpty(record.subject),
    stringOrEmpty(record.email_body) || stringOrEmpty(record.body),
    stringOrEmpty(record.follow_up_message) || stringOrEmpty(record.follow_up)
  );

  const idValue =
    record.id ??
    record.history_id ??
    record.email_history_id ??
    `${stringOrEmpty(record.name)}-${stringOrEmpty(record.created_at)}`;

  return {
    id: typeof idValue === 'number' || typeof idValue === 'string' ? idValue : String(idValue),
    name: stringOrEmpty(record.name) || stringOrEmpty(record.prospect_name) || 'Unknown Prospect',
    jobTitle: stringOrEmpty(record.job_title) || stringOrEmpty(record.prospect_title) || '—',
    company: stringOrEmpty(record.company) || stringOrEmpty(record.prospect_company) || '—',
    profileSummary: stringOrEmpty(record.profile_summary),
    goal: stringOrEmpty(record.goal) || stringOrEmpty(record.outreach_goal),
    tone: stringOrEmpty(record.tone) || 'Professional',
    productDescription: stringOrEmpty(record.product_description),
    senderName: stringOrEmpty(record.sender_name),
    senderDesignation: stringOrEmpty(record.sender_designation),
    senderCompany: stringOrEmpty(record.sender_company),
    subject: parsed.subject || 'No subject available',
    body: parsed.body,
    followUp: parsed.followUp,
    rawEmail,
    aiProvider:
      stringOrEmpty(record.ai_provider) ||
      stringOrEmpty(record.provider) ||
      'Unknown',
    aiModel:
      stringOrEmpty(record.ai_model) ||
      stringOrEmpty(record.model) ||
      '—',
    createdAt:
      stringOrEmpty(record.created_at) ||
      stringOrEmpty(record.generated_at) ||
      stringOrEmpty(record.timestamp) ||
      '',
  };
}

function stringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : value != null ? String(value) : '';
}

export function formatDateTime(dateInput?: string | null): string {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return dateInput;
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(dateInput?: string | null): string {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return dateInput;
  }
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

/**
 * Formats a date string ("YYYY-MM-DD") and time string ("HH:MM")
 * into an ISO 8601 string with the browser's local UTC offset, e.g. "2026-12-20T10:00:00+05:30".
 */
export function toLocalIsoWithOffset(dateStr: string, timeStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const localDate = new Date(year, month - 1, day, hour, minute, 0);

  const offsetMinutes = -localDate.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = String(Math.floor(absOffset / 60)).padStart(2, '0');
  const offsetMins = String(absOffset % 60).padStart(2, '0');

  return `${dateStr}T${timeStr}:00${sign}${offsetHours}:${offsetMins}`;
}

export interface CsvValidationResult {
  valid: boolean;
  headers: string[];
  missingColumns: string[];
  rowCount: number;
  error?: string;
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export function validateCsvContent(text: string): CsvValidationResult {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return {
      valid: false,
      headers: [],
      missingColumns: [...REQUIRED_CSV_COLUMNS],
      rowCount: 0,
      error: 'The uploaded CSV file is empty.',
    };
  }

  const lines = normalized.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
    const missingColumns = REQUIRED_CSV_COLUMNS.filter((col) => !headers.includes(col));
    return {
      valid: false,
      headers,
      missingColumns,
      rowCount: 0,
      error: 'The CSV file must include a header row and at least one prospect row.',
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const missingColumns = REQUIRED_CSV_COLUMNS.filter((col) => !headers.includes(col));

  if (missingColumns.length > 0) {
    return {
      valid: false,
      headers,
      missingColumns,
      rowCount: lines.length - 1,
      error: `Missing required columns: ${missingColumns.join(', ')}`,
    };
  }

  return {
    valid: true,
    headers,
    missingColumns: [],
    rowCount: lines.length - 1,
  };
}

export function buildSampleCsvContent(): string {
  const headers = REQUIRED_CSV_COLUMNS.join(',');
  const rows = [
    [
      'Aarav Mehta',
      'VP of Revenue Operations',
      'FinStack Cloud',
      'Scaling mid-market B2B payments team from 40 to 120 reps across APAC and EMEA.',
      'Book a 20-minute discovery call to discuss outbound pipeline automation',
      'Professional',
      'AI-powered B2B outreach automation platform that researches prospects and drafts personalized sequences.',
      'Priya Sharma',
      'Enterprise Account Executive',
      'OutreachFlow',
    ],
    [
      'Elena Rostova',
      'Head of Growth',
      'MetricPulse',
      'Recently launched self-serve analytics tier and hiring SDRs for enterprise expansion.',
      'Introduce personalized cold outreach workflows to improve reply rates',
      'Persuasive',
      'AI-powered B2B outreach automation platform that researches prospects and drafts personalized sequences.',
      'Priya Sharma',
      'Enterprise Account Executive',
      'OutreachFlow',
    ],
  ];

  const escapeCell = (cell: string) =>
    /[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;

  return [headers, ...rows.map((row) => row.map(escapeCell).join(','))].join('\n');
}
