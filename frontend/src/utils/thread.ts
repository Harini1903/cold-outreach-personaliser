import { ApiClientError } from '../services/api';
import type { GenerateEmailPayload } from '../types/outreach';
import type {
  CsvThreadEntry,
  EmailThreadEntry,
  ThreadEntry,
} from '../types/dashboard';

export function toErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}

export function createEmailEntry(
  id: string,
  promptText: string,
  payload: GenerateEmailPayload
): EmailThreadEntry {
  return {
    id,
    kind: 'email',
    promptText,
    payload,
    status: 'loading',
  };
}

export function createCsvEntry(
  id: string,
  file: File,
  rowCount: number
): CsvThreadEntry {
  return {
    id,
    kind: 'csv',
    fileName: file.name,
    fileSize: file.size,
    rowCount,
    status: 'loading',
    uploadPercent: 0,
  };
}

export function updateEmailEntry(
  entries: ThreadEntry[],
  id: string,
  patch: Partial<EmailThreadEntry>
): ThreadEntry[] {
  return entries.map((item) =>
    item.id === id && item.kind === 'email' ? { ...item, ...patch } : item
  );
}

export function updateCsvEntry(
  entries: ThreadEntry[],
  id: string,
  patch: Partial<CsvThreadEntry>
): ThreadEntry[] {
  return entries.map((item) =>
    item.id === id && item.kind === 'csv' ? { ...item, ...patch } : item
  );
}
