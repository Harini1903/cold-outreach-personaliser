import type {
  EmailTone,
  GenerateEmailPayload,
  GenerateEmailResult,
} from './outreach';

export interface SenderProfile {
  sender_name: string;
  sender_designation: string;
  sender_company: string;
  product_description: string;
}

export interface ProspectDraft {
  name: string;
  jobTitle: string;
  company: string;
  goal: string;
}

export type ComposerPanel = 'none' | 'prospect' | 'sender';

export interface StarterPromptPreset {
  id: string;
  cardTitle: string;
  cardDescription: string;
  prompt: string;
  name: string;
  title: string;
  company: string;
  goal: string;
  tone: EmailTone;
}

export interface EmailThreadEntry {
  id: string;
  kind: 'email';
  promptText: string;
  payload: GenerateEmailPayload;
  status: 'loading' | 'success' | 'error';
  result?: GenerateEmailResult;
  error?: string;
}

export interface CsvThreadEntry {
  id: string;
  kind: 'csv';
  fileName: string;
  fileSize: number;
  rowCount: number;
  status: 'loading' | 'success' | 'error';
  uploadPercent: number;
  downloadUrl?: string;
  outputFilename?: string;
  outputSize?: number;
  error?: string;
}

export type ThreadEntry = EmailThreadEntry | CsvThreadEntry;
