import { FileSpreadsheet } from 'lucide-react';
import { formatBytes } from '../../utils/emailParser';

interface CsvPromptBubbleProps {
  fileName: string;
  fileSize: number;
  rowCount: number;
}

export default function CsvPromptBubble({
  fileName,
  fileSize,
  rowCount,
}: CsvPromptBubbleProps) {
  return (
    <div className="flex justify-end">
      <div className="max-w-md rounded-2xl rounded-br-sm bg-[#0B162C] px-4 py-3 text-sm text-white shadow-2xs">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="h-4 w-4 text-blue-400 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium truncate">{fileName}</p>
            <p className="text-xs text-slate-300 tabular-nums">
              {formatBytes(fileSize)} · {rowCount} prospect rows
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
