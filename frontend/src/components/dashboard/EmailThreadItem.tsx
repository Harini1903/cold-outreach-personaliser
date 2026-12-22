import type { EmailThreadEntry } from '../../types/dashboard';
import EmailPromptBubble from './EmailPromptBubble';
import EmailResponseCard from './EmailResponseCard';

interface EmailThreadItemProps {
  entry: EmailThreadEntry;
  copiedKey: string | null;
  isSubmitting: boolean;
  onCopy: (text: string, key: string, label: string) => void;
  onRetry: (entry: EmailThreadEntry) => void;
  onSchedule: (entry: EmailThreadEntry) => void;
}

export default function EmailThreadItem({
  entry,
  copiedKey,
  isSubmitting,
  onCopy,
  onRetry,
  onSchedule,
}: EmailThreadItemProps) {
  return (
    <div className="space-y-3">
      <EmailPromptBubble payload={entry.payload} promptText={entry.promptText} />
      <EmailResponseCard
        entry={entry}
        copiedKey={copiedKey}
        isSubmitting={isSubmitting}
        onCopy={onCopy}
        onRetry={() => onRetry(entry)}
        onSchedule={() => onSchedule(entry)}
      />
    </div>
  );
}
