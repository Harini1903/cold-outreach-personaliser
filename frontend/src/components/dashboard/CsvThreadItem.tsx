import type { CsvThreadEntry } from '../../types/dashboard';
import CsvPromptBubble from './CsvPromptBubble';
import CsvResponseCard from './CsvResponseCard';

interface CsvThreadItemProps {
  entry: CsvThreadEntry;
}

export default function CsvThreadItem({ entry }: CsvThreadItemProps) {
  return (
    <div className="space-y-3">
      <CsvPromptBubble
        fileName={entry.fileName}
        fileSize={entry.fileSize}
        rowCount={entry.rowCount}
      />
      <CsvResponseCard entry={entry} />
    </div>
  );
}
