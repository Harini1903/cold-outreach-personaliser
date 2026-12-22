import { FileSpreadsheet, X } from 'lucide-react';
import { formatBytes, type CsvValidationResult } from '../../utils/emailParser';

interface CsvAttachmentChipProps {
  file: File;
  validation: CsvValidationResult | null;
  onRemove: () => void;
}

export default function CsvAttachmentChip({
  file,
  validation,
  onRemove,
}: CsvAttachmentChipProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <FileSpreadsheet className="h-5 w-5 text-blue-600 shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900 truncate">
            {file.name}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {formatBytes(file.size)}
            {validation
              ? ` · ${validation.rowCount} rows · ${
                  validation.valid ? 'Ready to generate' : validation.error
                }`
              : ''}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-red-600"
        aria-label="Remove attached CSV"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
