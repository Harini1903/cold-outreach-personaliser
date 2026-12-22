import { AlertCircle, CheckCircle2, Download } from 'lucide-react';
import type { CsvThreadEntry } from '../../types/dashboard';
import { formatBytes } from '../../utils/emailParser';
import CsvProgressPanel from './CsvProgressPanel';

interface CsvResponseCardProps {
  entry: CsvThreadEntry;
}

export default function CsvResponseCard({ entry }: CsvResponseCardProps) {
  return (
    <div className="flex justify-start">
      <div className="w-full max-w-xl rounded-2xl rounded-bl-sm border border-slate-200 bg-white p-5 shadow-2xs">
        {entry.status === 'loading' && (
          <CsvProgressPanel uploadPercent={entry.uploadPercent} />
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
  );
}
