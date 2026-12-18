export type EmailTone =
  | 'Professional'
  | 'Friendly'
  | 'Persuasive'
  | 'Formal'
  | 'Casual';

export interface GenerateEmailPayload {
  name: string;
  job_title: string;
  company: string;
  profile_summary: string;
  goal: string;
  tone: EmailTone | string;
  product_description: string;
  sender_name: string;
  sender_designation: string;
  sender_company: string;
}

export interface ParsedEmail {
  subject: string;
  body: string;
  followUp: string;
  raw: string;
}

export interface GenerateEmailResult {
  historyId: number | string | null;
  aiProvider: string;
  aiModel: string;
  parsed: ParsedEmail;
}

export interface EmailHistoryItem {
  id: number | string;
  name: string;
  jobTitle: string;
  company: string;
  profileSummary: string;
  goal: string;
  tone: string;
  productDescription: string;
  senderName: string;
  senderDesignation: string;
  senderCompany: string;
  subject: string;
  body: string;
  followUp: string;
  rawEmail: string;
  aiProvider: string;
  aiModel: string;
  createdAt: string;
}

export interface HistoryResponse {
  items: EmailHistoryItem[];
  total: number;
  skip: number;
  limit: number;
  hasMore: boolean;
}

export interface CalendarStatus {
  connected: boolean;
  email?: string;
  message?: string;
}

export interface CalendarInfo {
  id: string;
  summary: string;
  primary?: boolean;
  timeZone?: string;
  accessRole?: string;
}

export interface CalendarTool {
  name: string;
  description: string;
}

export interface CreateEventPayload {
  summary: string;
  email_history_id: number;
  startTime: string;
  endTime: string;
  description: string;
}

export interface CreateEventResult {
  id?: string;
  summary: string;
  startTime: string;
  endTime: string;
  htmlLink?: string;
  status?: string;
  message?: string;
}

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
}
