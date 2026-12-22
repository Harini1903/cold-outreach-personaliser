import { Check, Copy } from 'lucide-react';

interface EmailSectionRowProps {
  label: string;
  value: string;
  copyKey: string;
  copiedKey: string | null;
  containerClassName: string;
  contentClassName: string;
  as?: 'p' | 'div';
  onCopy: (text: string, key: string, label: string) => void;
}

export default function EmailSectionRow({
  label,
  value,
  copyKey,
  copiedKey,
  containerClassName,
  contentClassName,
  as = 'div',
  onCopy,
}: EmailSectionRowProps) {
  const ContentTag = as;
  const isCopied = copiedKey === copyKey;

  return (
    <div className={containerClassName}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </span>
        <button
          type="button"
          onClick={() => onCopy(value, copyKey, label === 'Email Body' ? 'Email body' : label)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          {isCopied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>Copy</span>
        </button>
      </div>
      <ContentTag className={contentClassName}>{value}</ContentTag>
    </div>
  );
}
