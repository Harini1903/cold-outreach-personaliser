import { ArrowUp, Download, Paperclip, SlidersHorizontal, User } from 'lucide-react';
import { EMAIL_TONES } from '../../constants/dashboard';
import type { EmailTone } from '../../types/outreach';
import type { ComposerPanel } from '../../types/dashboard';
import { downloadSampleCsv } from '../../utils/csv';
import { useAuth } from '../../hooks/useAuth';

interface ComposerToolbarProps {
  hasCsv: boolean;
  csvValid: boolean;
  activePanel: ComposerPanel;
  prospectCount: number;
  senderName: string;
  senderComplete: boolean;
  tone: EmailTone;
  isSubmitting: boolean;
  onAttachCsv: () => void;
  onTogglePanel: (panel: Exclude<ComposerPanel, 'none'>) => void;
  onToneChange: (tone: EmailTone) => void;
}

interface EmailToolbarControlsProps {
  activePanel: ComposerPanel;
  prospectCount: number;
  senderName: string;
  senderComplete: boolean;
  tone: EmailTone;
  onTogglePanel: (panel: Exclude<ComposerPanel, 'none'>) => void;
  onToneChange: (tone: EmailTone) => void;
}

function EmailToolbarControls({
  activePanel,
  prospectCount,
  senderName,
  senderComplete,
  tone,
  onTogglePanel,
  onToneChange,
}: EmailToolbarControlsProps) {
  const { user } = useAuth();
  const displaySender = senderName.trim() || user?.name || 'Not set';
  const prospectActive = activePanel === 'prospect';
  const senderClass =
    activePanel === 'sender'
      ? 'border-blue-300 bg-blue-50 text-blue-700'
      : !senderComplete
        ? 'border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-50'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';

  return (
    <>
      <button
        type="button"
        onClick={() => onTogglePanel('prospect')}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
          prospectActive ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Prospect{prospectCount > 0 ? ` (${prospectCount})` : ''}</span>
      </button>
      <button
        type="button"
        onClick={() => onTogglePanel('sender')}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${senderClass}`}
      >
        <User className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sender: {displaySender}</span>
      </button>
      <select
        value={tone}
        onChange={(e) => onToneChange(e.target.value as EmailTone)}
        aria-label="Email Tone"
        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
      >
        {EMAIL_TONES.map((item) => (
          <option key={item} value={item}>{item}</option>
        ))}
      </select>
    </>
  );
}

export default function ComposerToolbar(props: ComposerToolbarProps) {
  const submitLabel = props.isSubmitting ? 'Sending...' : props.hasCsv ? 'Generate CSV' : 'Send';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={props.onAttachCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <Paperclip className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span>Attach CSV</span>
        </button>
        {!props.hasCsv ? (
          <EmailToolbarControls
            activePanel={props.activePanel}
            prospectCount={props.prospectCount}
            senderName={props.senderName}
            senderComplete={props.senderComplete}
            tone={props.tone}
            onTogglePanel={props.onTogglePanel}
            onToneChange={props.onToneChange}
          />
        ) : (
          <button
            type="button"
            onClick={downloadSampleCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sample CSV</span>
          </button>
        )}
      </div>
      <button
        type="submit"
        disabled={props.isSubmitting || (props.hasCsv && !props.csvValid)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
      >
        <span>{submitLabel}</span>
        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
