import { X } from 'lucide-react';
import type { ProspectDraft } from '../../types/dashboard';

interface ProspectPanelProps {
  prospect: ProspectDraft;
  onChange: <K extends keyof ProspectDraft>(key: K, value: ProspectDraft[K]) => void;
  onClose: () => void;
}

const INPUT_CLASS =
  'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none';

const FIELDS: Array<{
  key: keyof ProspectDraft;
  placeholder: string;
  label: string;
}> = [
  { key: 'name', placeholder: 'Prospect name', label: 'Prospect Name' },
  { key: 'jobTitle', placeholder: 'Job title', label: 'Job Title' },
  { key: 'company', placeholder: 'Company', label: 'Company Name' },
  { key: 'goal', placeholder: 'Outreach goal', label: 'Outreach Goal' },
];

export default function ProspectPanel({
  prospect,
  onChange,
  onClose,
}: ProspectPanelProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">
          Prospect Details (optional if written in prompt)
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700"
          aria-label="Close prospect panel"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {FIELDS.map(({ key, placeholder, label }) => (
          <input
            key={key}
            type="text"
            value={prospect[key]}
            onChange={(e) => onChange(key, e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className={INPUT_CLASS}
          />
        ))}
      </div>
    </div>
  );
}
