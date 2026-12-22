import { CalendarPlus, Copy, RefreshCw } from 'lucide-react';

interface EmailResponseActionsProps {
  isSubmitting: boolean;
  onCopyAll: () => void;
  onRegenerate: () => void;
  onSchedule: () => void;
}

export default function EmailResponseActions({
  isSubmitting,
  onCopyAll,
  onRegenerate,
  onSchedule,
}: EmailResponseActionsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCopyAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Copy All</span>
        </button>
        <button
          type="button"
          onClick={onRegenerate}
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Regenerate</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onSchedule}
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Schedule Follow-up</span>
      </button>
    </div>
  );
}
