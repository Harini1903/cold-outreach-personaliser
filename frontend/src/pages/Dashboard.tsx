import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUp,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Paperclip,
  RefreshCw,
  Send,
  Settings as SettingsIcon,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import LoadingSpinner from '../components/Loading';
import { useNotification } from '../hooks/useNotification';
import { ApiClientError, outreachApi } from '../services/api';
import type {
  CalendarStatus,
  EmailTone,
  GenerateEmailPayload,
  GenerateEmailResult,
} from '../types/outreach';
import {
  buildSampleCsvContent,
  formatBytes,
  validateCsvContent,
  type CsvValidationResult,
} from '../utils/emailParser';

const SENDER_STORAGE_KEY = 'cold_outreach_sender_profile';

const TONES: EmailTone[] = [
  'Professional',
  'Friendly',
  'Persuasive',
  'Formal',
  'Casual',
];

interface SenderProfile {
  sender_name: string;
  sender_designation: string;
  sender_company: string;
  product_description: string;
}

const DEFAULT_SENDER: SenderProfile = {
  sender_name: 'Harini',
  sender_designation: '',
  sender_company: '',
  product_description: '',
};

function loadSavedSender(): SenderProfile {
  try {
    const raw = window.localStorage.getItem(SENDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SenderProfile>;
      return {
        sender_name: parsed.sender_name || 'Harini',
        sender_designation: parsed.sender_designation ?? '',
        sender_company: parsed.sender_company ?? '',
        product_description: parsed.product_description ?? '',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_SENDER;
}

/**
 * Extracts prospect details from natural prompt text when structured fields are left blank,
 * e.g. "Write to Aarav Mehta, VP of Sales at FinStack about booking a 15-min demo"
 */
function inferProspectFromPrompt(prompt: string): {
  name: string;
  jobTitle: string;
  company: string;
  goal: string;
} {
  const text = prompt.trim();
  let name = '';
  let jobTitle = '';
  let company = '';
  let goal = '';

  const fullPattern = text.match(
    /(?:write(?:\s+an?\s+email)?\s+to|email|reach\s+out\s+to|pitch)\s+([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){0,2}),\s*([^,\n]+?)\s+at\s+([A-Za-z0-9&.'\-\s]+?)(?:[,.]|\s+(?:about|to|for|regarding|goal)\b|$)/i
  );

  if (fullPattern) {
    name = fullPattern[1].trim();
    jobTitle = fullPattern[2].trim();
    company = fullPattern[3].trim();
  } else {
    const atPattern = text.match(
      /([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+)?)\s*(?:\(|,|-|\bat\b)\s*([A-Za-z0-9&.'\-\s]{2,40})/
    );
    if (atPattern) {
      name = atPattern[1].trim();
      company = atPattern[2].trim();
    }
  }

  const goalMatch = text.match(
    /(?:goal\s*:|to\s+book|to\s+schedule|about|regarding|for)\s+([^.\n]+)/i
  );
  if (goalMatch) {
    goal = goalMatch[1].trim();
  }

  return { name, jobTitle, company, goal };
}

type ThreadEntry =
  | {
      id: string;
      kind: 'email';
      promptText: string;
      payload: GenerateEmailPayload;
      status: 'loading' | 'success' | 'error';
      result?: GenerateEmailResult;
      error?: string;
    }
  | {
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
    };

export default function Dashboard() {
  const navigate = useNavigate();
  const { notify } = useNotification();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const [historyTotal, setHistoryTotal] = useState<number | null>(null);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null);

  // Flexible collapsible panels (collapsed by default so composer never blocks screen)
  const [activePanel, setActivePanel] = useState<'none' | 'prospect' | 'sender'>('none');

  // Natural prompt + optional structured fields
  const [promptInput, setPromptInput] = useState('');
  const [prospectName, setProspectName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [goal, setGoal] = useState('');
  const [tone, setTone] = useState<EmailTone>('Professional');
  const [sender, setSender] = useState<SenderProfile>(loadSavedSender);

  // CSV attachment state inside the same composer
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvValidation, setCsvValidation] = useState<CsvValidationResult | null>(null);
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);

  // Thread state
  const [thread, setThread] = useState<ThreadEntry[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  useEffect(() => {
    if (thread.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [thread]);

  useEffect(() => {
    return () => {
      for (const entry of thread) {
        if (entry.kind === 'csv' && entry.downloadUrl) {
          URL.revokeObjectURL(entry.downloadUrl);
        }
      }
    };
  }, [thread]);

  function updateSenderField<K extends keyof SenderProfile>(
    key: K,
    value: SenderProfile[K]
  ) {
    setSender((prev) => {
      const next = { ...prev, [key]: value };
      try {
        window.localStorage.setItem(SENDER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  async function handleCopy(text: string, key: string, label: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      notify({
        type: 'success',
        title: 'Copied',
        message: `${label} copied to clipboard.`,
        durationMs: 2200,
      });
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      notify({
        type: 'error',
        title: 'Copy unavailable',
        message: 'Clipboard access was blocked by your browser.',
      });
    }
  }

  async function attachCsvFile(file: File) {
    const isCsvName = file.name.toLowerCase().endsWith('.csv');
    if (!isCsvName && file.type !== 'text/csv') {
      notify({
        type: 'error',
        title: 'Invalid file',
        message: 'Please attach a valid .csv file.',
      });
      return;
    }

    try {
      const text = await file.text();
      const validation = validateCsvContent(text);
      setCsvFile(file);
      setCsvValidation(validation);

      if (!validation.valid && validation.error) {
        notify({
          type: 'warning',
          title: 'CSV validation issue',
          message: validation.error,
        });
      }
    } catch {
      notify({
        type: 'error',
        title: 'File read error',
        message: 'Unable to read the selected CSV file.',
      });
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void attachCsvFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingCsv(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void attachCsvFile(file);
    }
  }

  function clearCsvAttachment() {
    setCsvFile(null);
    setCsvValidation(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleDownloadSampleCsv() {
    const csv = buildSampleCsvContent();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample_outreach_prospects.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function submitEmailGeneration(
    payload: GenerateEmailPayload,
    promptText: string
  ) {
    const entryId = `email-${Date.now()}`;
    setIsSubmitting(true);

    setThread((prev) => [
      ...prev,
      {
        id: entryId,
        kind: 'email',
        promptText,
        payload,
        status: 'loading',
      },
    ]);

    try {
      const result = await outreachApi.generateEmail(payload);
      setThread((prev) =>
        prev.map((item) =>
          item.id === entryId ? { ...item, status: 'success', result } : item
        )
      );
      setBackendReachable(true);
      void refreshMeta();
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to reach the backend to generate this email.';
      setThread((prev) =>
        prev.map((item) =>
          item.id === entryId ? { ...item, status: 'error', error: message } : item
        )
      );
      notify({
        type: 'error',
        title: 'Generation failed',
        message,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    if (isSubmitting) return;

    // If a CSV file is attached, run batch CSV generation
    if (csvFile) {
      if (!csvValidation?.valid) {
        notify({
          type: 'warning',
          title: 'CSV check required',
          message:
            csvValidation?.error ||
            'Please attach a valid CSV containing all 10 required columns.',
        });
        return;
      }

      const entryId = `csv-${Date.now()}`;
      const fileToSend = csvFile;
      const rowCount = csvValidation.rowCount;
      setIsSubmitting(true);

      setThread((prev) => [
        ...prev,
        {
          id: entryId,
          kind: 'csv',
          fileName: fileToSend.name,
          fileSize: fileToSend.size,
          rowCount,
          status: 'loading',
          uploadPercent: 0,
        },
      ]);

      try {
        const res = await outreachApi.generateBatch(fileToSend, (percent) => {
          setThread((prev) =>
            prev.map((item) =>
              item.id === entryId && item.kind === 'csv'
                ? { ...item, uploadPercent: percent }
                : item
            )
          );
        });

        const downloadUrl = URL.createObjectURL(res.blob);
        setThread((prev) =>
          prev.map((item) =>
            item.id === entryId && item.kind === 'csv'
              ? {
                  ...item,
                  status: 'success',
                  downloadUrl,
                  outputFilename: res.filename,
                  outputSize: res.blob.size,
                }
              : item
          )
        );
        clearCsvAttachment();
        setBackendReachable(true);
        notify({
          type: 'success',
          title: 'Batch CSV ready',
          message: `${res.filename} is ready to download.`,
        });
      } catch (error) {
        const message =
          error instanceof ApiClientError
            ? error.message
            : 'Bulk CSV generation failed.';
        setThread((prev) =>
          prev.map((item) =>
            item.id === entryId && item.kind === 'csv'
              ? { ...item, status: 'error', error: message }
              : item
          )
        );
        notify({
          type: 'error',
          title: 'Batch failed',
          message,
        });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Single email flow: merge explicit fields with natural prompt inference
    const trimmedPrompt = promptInput.trim();
    const inferred = trimmedPrompt ? inferProspectFromPrompt(trimmedPrompt) : null;

    const finalName = prospectName.trim() || inferred?.name || '';
    const finalCompany = company.trim() || inferred?.company || '';
    const finalJobTitle = jobTitle.trim() || inferred?.jobTitle || '';
    const finalGoal = goal.trim() || inferred?.goal || '';
    const finalSummary = trimmedPrompt || `${finalName} (${finalJobTitle} at ${finalCompany})`;

    if (!finalName || !finalCompany) {
      setActivePanel('prospect');
      notify({
        type: 'warning',
        title: 'Add prospect name & company',
        message:
          'Write them in your prompt (e.g. "Email Aarav Mehta, VP Sales at FinStack...") or fill Prospect Details.',
      });
      return;
    }

    if (
      !sender.sender_name.trim() ||
      !sender.sender_designation.trim() ||
      !sender.sender_company.trim() ||
      !sender.product_description.trim()
    ) {
      setActivePanel('sender');
      notify({
        type: 'warning',
        title: 'Complete your sender profile',
        message: 'Fill in your role, company, and product pitch once to save them.',
      });
      return;
    }

    const payload: GenerateEmailPayload = {
      name: finalName,
      job_title: finalJobTitle || 'Decision Maker',
      company: finalCompany,
      profile_summary: finalSummary,
      goal: finalGoal || 'Schedule an introductory discovery call',
      tone,
      product_description: sender.product_description.trim(),
      sender_name: sender.sender_name.trim(),
      sender_designation: sender.sender_designation.trim(),
      sender_company: sender.sender_company.trim(),
    };

    const displayPrompt =
      trimmedPrompt ||
      `Draft a ${tone.toLowerCase()} email to ${finalName} (${payload.job_title} at ${finalCompany}) — ${payload.goal}`;

    setPromptInput('');
    setProspectName('');
    setJobTitle('');
    setCompany('');
    setGoal('');
    setActivePanel('none');

    await submitEmailGeneration(payload, displayPrompt);
  }

  function handlePromptKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  function applyStarterPrompt(preset: {
    prompt: string;
    name: string;
    title: string;
    company: string;
    goal: string;
    tone: EmailTone;
  }) {
    clearCsvAttachment();
    setPromptInput(preset.prompt);
    setProspectName(preset.name);
    setJobTitle(preset.title);
    setCompany(preset.company);
    setGoal(preset.goal);
    setTone(preset.tone);
  }

  const senderComplete =
    Boolean(sender.sender_name.trim()) &&
    Boolean(sender.sender_designation.trim()) &&
    Boolean(sender.sender_company.trim()) &&
    Boolean(sender.product_description.trim());

  const prospectCount = [prospectName, jobTitle, company, goal].filter((v) =>
    v.trim()
  ).length;

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-4xl flex-col">
      {/* Top Context Strip */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-slate-800">Harini&apos;s Outreach Chat</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {historyTotal !== null ? `${historyTotal} emails in history` : 'Backend offline'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Calendar:{' '}
            <span
              className={
                calendarStatus?.connected
                  ? 'font-medium text-emerald-700'
                  : 'text-slate-600'
              }
            >
              {calendarStatus === null
                ? 'Unavailable'
                : calendarStatus.connected
                  ? 'Connected'
                  : 'Not connected'}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          {backendReachable === false && (
            <Link
              to="/settings"
              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
            >
              <SettingsIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Set Backend URL</span>
            </Link>
          )}
          {thread.length > 0 && (
            <button
              type="button"
              onClick={() => setThread([])}
              className="font-medium text-slate-500 hover:text-slate-800"
            >
              New Chat
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Thread Region (never overlapped by composer) */}
      <div className="min-h-0 flex-1 overflow-y-auto py-6 pr-1">
        {thread.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B162C] text-white shadow-xs">
              <Send className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-slate-900">
              Hi Harini, what would you like to send?
            </h2>
            <p className="mt-1.5 max-w-lg text-sm text-slate-600 leading-relaxed">
              Type a prompt describing your prospect, or attach a CSV file to generate personalized emails in bulk.
            </p>

            <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3 text-left">
              <button
                type="button"
                onClick={() =>
                  applyStarterPrompt({
                    prompt:
                      'Write to Aarav Mehta, VP of Revenue Operations at FinStack Cloud. Scaling mid-market B2B payments team across APAC; posted about SDR productivity.',
                    name: 'Aarav Mehta',
                    title: 'VP of Revenue Operations',
                    company: 'FinStack Cloud',
                    goal: 'Book a 20-minute discovery call',
                    tone: 'Professional',
                  })
                }
                className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-blue-300 hover:bg-blue-50/30 transition-colors"
              >
                <p className="text-xs font-semibold text-slate-900">
                  Draft for VP of RevOps
                </p>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                  Fill a sample prompt for a B2B revenue leader.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  applyStarterPrompt({
                    prompt:
                      'Write a persuasive outreach email to Elena Rostova, Head of Growth at MetricPulse, who recently launched a self-serve analytics tier.',
                    name: 'Elena Rostova',
                    title: 'Head of Growth',
                    company: 'MetricPulse',
                    goal: 'Introduce automated outbound personalization',
                    tone: 'Persuasive',
                  })
                }
                className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-blue-300 hover:bg-blue-50/30 transition-colors"
              >
                <p className="text-xs font-semibold text-slate-900">
                  Growth leader pitch
                </p>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                  Persuasive cold outreach for a product-led SaaS team.
                </p>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors"
              >
                <p className="text-xs font-semibold text-slate-900">
                  Upload prospect CSV
                </p>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                  Attach a CSV file and download personalized emails for all rows.
                </p>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {thread.map((entry) =>
              entry.kind === 'email' ? (
                <div key={entry.id} className="space-y-3">
                  {/* User Turn */}
                  <div className="flex justify-end">
                    <div className="max-w-2xl rounded-2xl rounded-br-sm bg-[#0B162C] px-4 py-3 text-sm text-slate-100 shadow-2xs">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="font-medium text-white">
                          {entry.payload.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.payload.job_title} at {entry.payload.company}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.payload.tone}</span>
                      </div>
                      <p className="mt-1.5 text-slate-200 leading-relaxed">
                        {entry.promptText}
                      </p>
                    </div>
                  </div>

                  {/* Response Turn */}
                  <div className="flex justify-start">
                    <div className="w-full max-w-3xl rounded-2xl rounded-bl-sm border border-slate-200 bg-white shadow-2xs overflow-hidden">
                      {entry.status === 'loading' && (
                        <div className="p-5">
                          <LoadingSpinner label="Drafting personalized email and follow-up..." />
                        </div>
                      )}

                      {entry.status === 'error' && (
                        <div className="flex items-start gap-3 p-5 text-sm text-red-900 bg-red-50/50">
                          <AlertCircle
                            className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
                            aria-hidden="true"
                          />
                          <div className="space-y-2">
                            <p className="font-medium">Could not generate email</p>
                            <p className="text-red-800">{entry.error}</p>
                            <div className="flex flex-wrap gap-3 pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void submitEmailGeneration(entry.payload, entry.promptText)
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 underline underline-offset-2"
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Retry</span>
                              </button>
                              <Link
                                to="/settings"
                                className="text-xs font-semibold text-blue-700 underline underline-offset-2"
                              >
                                Check Backend Settings
                              </Link>
                            </div>
                          </div>
                        </div>
                      )}

                      {entry.status === 'success' && entry.result && (
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs text-slate-600">
                            <span className="font-medium text-indigo-700">
                              {entry.result.aiProvider} · {entry.result.aiModel}
                            </span>
                            {entry.result.historyId !== null && (
                              <span className="font-mono tabular-nums text-slate-500">
                                History #{entry.result.historyId}
                              </span>
                            )}
                          </div>

                          <div className="divide-y divide-slate-100">
                            <div className="px-5 py-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                  Subject
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopy(
                                      entry.result!.parsed.subject,
                                      `${entry.id}-subj`,
                                      'Subject'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
                                >
                                  {copiedKey === `${entry.id}-subj` ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                  <span>Copy</span>
                                </button>
                              </div>
                              <p className="mt-1 text-sm font-semibold text-slate-900">
                                {entry.result.parsed.subject}
                              </p>
                            </div>

                            <div className="px-5 py-4">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                  Email Body
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopy(
                                      entry.result!.parsed.body,
                                      `${entry.id}-body`,
                                      'Email body'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
                                >
                                  {copiedKey === `${entry.id}-body` ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                  <span>Copy</span>
                                </button>
                              </div>
                              <div className="mt-2 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
                                {entry.result.parsed.body}
                              </div>
                            </div>

                            {entry.result.parsed.followUp && (
                              <div className="bg-slate-50/50 px-5 py-3.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                    Follow-up
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopy(
                                        entry.result!.parsed.followUp,
                                        `${entry.id}-fu`,
                                        'Follow-up'
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
                                  >
                                    {copiedKey === `${entry.id}-fu` ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>Copy</span>
                                  </button>
                                </div>
                                <div className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
                                  {entry.result.parsed.followUp}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopy(
                                    `Subject: ${entry.result!.parsed.subject}\n\n${entry.result!.parsed.body}\n\nFollow-up:\n${entry.result!.parsed.followUp}`,
                                    `${entry.id}-all`,
                                    'Complete email'
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy All</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void submitEmailGeneration(entry.payload, entry.promptText)
                                }
                                disabled={isSubmitting}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Regenerate</span>
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                navigate('/calendar', {
                                  state: {
                                    emailHistoryId: entry.result!.historyId,
                                    prospectName: entry.payload.name,
                                    company: entry.payload.company,
                                    subject: entry.result!.parsed.subject,
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Schedule Follow-up</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div key={entry.id} className="space-y-3">
                  {/* CSV Turn */}
                  <div className="flex justify-end">
                    <div className="max-w-md rounded-2xl rounded-br-sm bg-[#0B162C] px-4 py-3 text-sm text-white shadow-2xs">
                      <div className="flex items-center gap-2.5">
                        <FileSpreadsheet className="h-4 w-4 text-blue-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium truncate">{entry.fileName}</p>
                          <p className="text-xs text-slate-300 tabular-nums">
                            {formatBytes(entry.fileSize)} · {entry.rowCount} prospect rows
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CSV Response */}
                  <div className="flex justify-start">
                    <div className="w-full max-w-xl rounded-2xl rounded-bl-sm border border-slate-200 bg-white p-5 shadow-2xs">
                      {entry.status === 'loading' && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <LoadingSpinner
                              label={
                                entry.uploadPercent < 100
                                  ? 'Uploading CSV...'
                                  : 'Generating batch outreach emails...'
                              }
                              size="sm"
                            />
                            <span className="font-mono text-xs tabular-nums text-slate-500">
                              {entry.uploadPercent}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full bg-blue-600 transition-all duration-200"
                              style={{ width: `${Math.max(entry.uploadPercent, 10)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {entry.status === 'error' && (
                        <div className="flex items-start gap-3 text-sm text-red-900">
                          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                          <div>
                            <p className="font-medium">Bulk CSV generation failed</p>
                            <p className="mt-0.5 text-red-800">{entry.error}</p>
                          </div>
                        </div>
                      )}

                      {entry.status === 'success' && entry.downloadUrl && (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">
                                Personalized CSV ready
                              </p>
                              <p className="text-xs text-slate-500 truncate tabular-nums">
                                {entry.outputFilename}
                                {entry.outputSize ? ` · ${formatBytes(entry.outputSize)}` : ''}
                              </p>
                            </div>
                          </div>

                          <a
                            href={entry.downloadUrl}
                            download={entry.outputFilename}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Download CSV</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            )}
            <div ref={threadEndRef} />
          </div>
        )}
      </div>

      {/* Compact, Non-Overlapping Chat Composer */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingCsv(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDraggingCsv(false);
        }}
        onDrop={handleDrop}
        className={`shrink-0 rounded-2xl border bg-white shadow-sm transition-colors ${
          isDraggingCsv ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="sr-only"
        />

        <form onSubmit={(e) => void handleSubmit(e)} className="p-3.5 space-y-2.5">
          {/* Expandable Prospect Panel (opens only when toggled) */}
          {activePanel === 'prospect' && !csvFile && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Prospect Details (optional if written in prompt)
                </span>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  className="text-slate-400 hover:text-slate-700"
                  aria-label="Close prospect panel"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  value={prospectName}
                  onChange={(e) => setProspectName(e.target.value)}
                  placeholder="Prospect name"
                  aria-label="Prospect Name"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Job title"
                  aria-label="Job Title"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Company"
                  aria-label="Company Name"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="Outreach goal"
                  aria-label="Outreach Goal"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Expandable Sender Panel (opens only when toggled) */}
          {activePanel === 'sender' && !csvFile && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Sender &amp; Product Profile (saved automatically)
                </span>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  className="text-slate-400 hover:text-slate-700"
                  aria-label="Close sender panel"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={sender.sender_name}
                  onChange={(e) => updateSenderField('sender_name', e.target.value)}
                  placeholder="Your name *"
                  aria-label="Sender Name"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={sender.sender_designation}
                  onChange={(e) =>
                    updateSenderField('sender_designation', e.target.value)
                  }
                  placeholder="Your role *"
                  aria-label="Sender Designation"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={sender.sender_company}
                  onChange={(e) =>
                    updateSenderField('sender_company', e.target.value)
                  }
                  placeholder="Your company *"
                  aria-label="Sender Company"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <input
                type="text"
                value={sender.product_description}
                onChange={(e) =>
                  updateSenderField('product_description', e.target.value)
                }
                placeholder="Your product or service pitch *"
                aria-label="Product or Service Description"
                className="block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}

          {/* CSV Attachment Chip OR Natural Prompt Input */}
          {csvFile ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <FileSpreadsheet className="h-5 w-5 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {csvFile.name}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatBytes(csvFile.size)}
                    {csvValidation
                      ? ` · ${csvValidation.rowCount} rows · ${
                          csvValidation.valid ? 'Ready to generate' : csvValidation.error
                        }`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearCsvAttachment}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-red-600"
                aria-label="Remove attached CSV"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <textarea
              rows={2}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={handlePromptKeyDown}
              placeholder="Message outreach assistant (e.g. Write to Aarav Mehta, VP of Sales at FinStack about booking a 15-min demo) — or drop a CSV here"
              aria-label="Outreach prompt"
              className="block w-full resize-none border-0 bg-transparent px-1 py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          )}

          {/* Compact Composer Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Paperclip className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Attach CSV</span>
              </button>

              {!csvFile ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePanel((curr) =>
                        curr === 'prospect' ? 'none' : 'prospect'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      activePanel === 'prospect'
                        ? 'border-blue-300 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Prospect{prospectCount > 0 ? ` (${prospectCount})` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActivePanel((curr) =>
                        curr === 'sender' ? 'none' : 'sender'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      activePanel === 'sender'
                        ? 'border-blue-300 bg-blue-50 text-blue-700'
                        : !senderComplete
                          ? 'border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-50'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Sender: {sender.sender_name.trim() || 'Harini'}
                    </span>
                  </button>

                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value as EmailTone)}
                    aria-label="Email Tone"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                  >
                    {TONES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sample CSV</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || (Boolean(csvFile) && !csvValidation?.valid)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                {isSubmitting
                  ? 'Sending...'
                  : csvFile
                    ? 'Generate CSV'
                    : 'Send'}
              </span>
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
