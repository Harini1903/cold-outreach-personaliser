import { X } from 'lucide-react';
import type { SenderProfile } from '../../types/dashboard';

interface SenderPanelProps {
  sender: SenderProfile;
  onChange: <K extends keyof SenderProfile>(key: K, value: SenderProfile[K]) => void;
  onClose: () => void;
}

const INPUT_CLASS =
  'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none';

const ROW_FIELDS: Array<{
  key: 'sender_name' | 'sender_designation' | 'sender_company';
  placeholder: string;
  label: string;
}> = [
  { key: 'sender_name', placeholder: 'Your name *', label: 'Sender Name' },
  { key: 'sender_designation', placeholder: 'Your role *', label: 'Sender Designation' },
  { key: 'sender_company', placeholder: 'Your company *', label: 'Sender Company' },
];

export default function SenderPanel({
  sender,
  onChange,
  onClose,
}: SenderPanelProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">
          Sender &amp; Product Profile (saved automatically)
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700"
          aria-label="Close sender panel"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {ROW_FIELDS.map(({ key, placeholder, label }) => (
          <input
            key={key}
            type="text"
            value={sender[key]}
            onChange={(e) => onChange(key, e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className={INPUT_CLASS}
          />
        ))}
      </div>
      <input
        type="text"
        value={sender.product_description}
        onChange={(e) => onChange('product_description', e.target.value)}
        placeholder="Your product or service pitch *"
        aria-label="Product or Service Description"
        className={`block w-full ${INPUT_CLASS}`}
      />
    </div>
  );
}
