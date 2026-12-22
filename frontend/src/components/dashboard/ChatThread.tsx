import type { RefObject } from 'react';
import type {
  EmailThreadEntry,
  StarterPromptPreset,
  ThreadEntry,
} from '../../types/dashboard';
import CsvThreadItem from './CsvThreadItem';
import EmailThreadItem from './EmailThreadItem';
import EmptyChatState from './EmptyChatState';

interface ChatThreadProps {
  thread: ThreadEntry[];
  threadEndRef: RefObject<HTMLDivElement | null>;
  copiedKey: string | null;
  isSubmitting: boolean;
  onSelectPreset: (preset: StarterPromptPreset) => void;
  onUploadCsv: () => void;
  onCopy: (text: string, key: string, label: string) => void;
  onRetryEmail: (entry: EmailThreadEntry) => void;
  onSchedule: (entry: EmailThreadEntry) => void;
}

export default function ChatThread({
  thread,
  threadEndRef,
  copiedKey,
  isSubmitting,
  onSelectPreset,
  onUploadCsv,
  onCopy,
  onRetryEmail,
  onSchedule,
}: ChatThreadProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto py-6 pr-1">
      {thread.length === 0 ? (
        <EmptyChatState
          onSelectPreset={onSelectPreset}
          onUploadCsv={onUploadCsv}
        />
      ) : (
        <div className="space-y-6">
          {thread.map((entry) =>
            entry.kind === 'email' ? (
              <EmailThreadItem
                key={entry.id}
                entry={entry}
                copiedKey={copiedKey}
                isSubmitting={isSubmitting}
                onCopy={onCopy}
                onRetry={onRetryEmail}
                onSchedule={onSchedule}
              />
            ) : (
              <CsvThreadItem key={entry.id} entry={entry} />
            )
          )}
          <div ref={threadEndRef} />
        </div>
      )}
    </div>
  );
}
