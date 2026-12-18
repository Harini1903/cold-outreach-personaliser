import { useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { useNotification } from '../hooks/useNotification';

interface EmailPreviewProps {
  subject: string;
  body: string;
  followUp: string;
  aiProvider: string;
  aiModel: string;
  historyId: number | string | null;
  prospectName?: string;
  company?: string;
  isRegenerating?: boolean;
  onRegenerate?: () => void;
  onScheduleFollowUp?: () => void;
}

type CopyTarget = 'subject' | 'body' | 'followUp' | 'complete' | null;

export default function EmailPreview({
  subject,
  body,
  followUp,
  aiProvider,
  aiModel,
  historyId,
  isRegenerating = false,
  onRegenerate,
  onScheduleFollowUp,
}: EmailPreviewProps) {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget>(null);
  const { notify } = useNotification();

  async function copyText(text: string, target: CopyTarget, label: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      notify({
        type: 'success',
        title: 'Copied to clipboard',
        message: `${label} copied successfully.`,
        durationMs: 2500,
      });
      window.setTimeout(() => {
        setCopiedTarget((current) => (current === target ? null : current));
      }, 2000);
    } catch {
      notify({
        type: 'error',
        title: 'Copy unavailable',
        message: 'Clipboard access was blocked by your browser.',
      });
    }
  }

  const completeEmailText = [
    subject ? `Subject: ${subject}` : '',
    body ? `\n${body}` : '',
    followUp ? `\n---\nFollow-up Message:\n${followUp}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      {/* Header & Unboxed Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-6 py-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <Mail className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-slate-900 truncate">
            Generated Outreach Preview
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="font-medium text-indigo-700">{aiProvider || 'Gemini'}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-mono">{aiModel || '—'}</span>
          {historyId !== null && historyId !== '' && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono tabular-nums text-slate-500">
                History #{historyId}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="divide-y divide-slate-200">
        {/* Subject */}
        <section className="px-6 py-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Subject Line
            </h3>
            <button
              type="button"
              onClick={() => copyText(subject, 'subject', 'Subject line')}
              disabled={!subject}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedTarget === 'subject' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Subject</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-2 text-sm font-medium text-slate-900 leading-relaxed">
            {subject || 'No subject line returned.'}
          </p>
        </section>

        {/* Email Body */}
        <section className="px-6 py-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Email Body
            </h3>
            <button
              type="button"
              onClick={() => copyText(body, 'body', 'Email body')}
              disabled={!body}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedTarget === 'body' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Body</span>
                </>
              )}
            </button>
          </div>
          <div className="mt-3 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
            {body || 'No email body returned.'}
          </div>
        </section>

        {/* Follow-up Message */}
        <section className="px-6 py-5 bg-slate-50/40">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Follow-up Message
            </h3>
            <button
              type="button"
              onClick={() => copyText(followUp, 'followUp', 'Follow-up message')}
              disabled={!followUp}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedTarget === 'followUp' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Follow-up</span>
                </>
              )}
            </button>
          </div>
          <div className="mt-3 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
            {followUp || 'No follow-up message returned.'}
          </div>
        </section>
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => copyText(completeEmailText, 'complete', 'Complete email')}
            disabled={!completeEmailText}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedTarget === 'complete' ? (
              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 text-slate-500" aria-hidden="true" />
            )}
            <span>Copy Complete Email</span>
          </button>

          {onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isRegenerating}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-4 w-4 text-slate-500 ${isRegenerating ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRegenerating ? 'Regenerating...' : 'Regenerate Email'}</span>
            </button>
          )}
        </div>

        {onScheduleFollowUp && (
          <button
            type="button"
            onClick={onScheduleFollowUp}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            <span>Schedule Follow-up</span>
          </button>
        )}
      </div>
    </div>
  );
}
