import LoadingSpinner from '../Loading';
import type { EmailThreadEntry } from '../../types/dashboard';
import { buildCompleteEmailText } from '../../utils/dashboard';
import EmailResponseActions from './EmailResponseActions';
import EmailResponseError from './EmailResponseError';
import EmailSectionRow from './EmailSectionRow';

interface EmailResponseCardProps {
  entry: EmailThreadEntry;
  copiedKey: string | null;
  isSubmitting: boolean;
  onCopy: (text: string, key: string, label: string) => void;
  onRetry: () => void;
  onSchedule: () => void;
}

export default function EmailResponseCard({
  entry,
  copiedKey,
  isSubmitting,
  onCopy,
  onRetry,
  onSchedule,
}: EmailResponseCardProps) {
  const { result } = entry;

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-3xl rounded-2xl rounded-bl-sm border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {entry.status === 'loading' && (
          <div className="p-5">
            <LoadingSpinner label="Drafting personalized email and follow-up..." />
          </div>
        )}
        {entry.status === 'error' && <EmailResponseError error={entry.error} onRetry={onRetry} />}
        {entry.status === 'success' && result && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs text-slate-600">
              <span className="font-medium text-indigo-700">
                {result.aiProvider} · {result.aiModel}
              </span>
              {result.historyId !== null && (
                <span className="font-mono tabular-nums text-slate-500">History #{result.historyId}</span>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              <EmailSectionRow
                label="Subject" value={result.parsed.subject} copyKey={`${entry.id}-subj`}
                copiedKey={copiedKey} containerClassName="px-5 py-3.5"
                contentClassName="mt-1 text-sm font-semibold text-slate-900" as="p" onCopy={onCopy}
              />
              <EmailSectionRow
                label="Email Body" value={result.parsed.body} copyKey={`${entry.id}-body`}
                copiedKey={copiedKey} containerClassName="px-5 py-4"
                contentClassName="mt-2 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed" onCopy={onCopy}
              />
              {result.parsed.followUp && (
                <EmailSectionRow
                  label="Follow-up" value={result.parsed.followUp} copyKey={`${entry.id}-fu`}
                  copiedKey={copiedKey} containerClassName="bg-slate-50/50 px-5 py-3.5"
                  contentClassName="mt-1.5 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed" onCopy={onCopy}
                />
              )}
            </div>
            <EmailResponseActions
              isSubmitting={isSubmitting} onRegenerate={onRetry} onSchedule={onSchedule}
              onCopyAll={() => onCopy(buildCompleteEmailText(result), `${entry.id}-all`, 'Complete email')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
