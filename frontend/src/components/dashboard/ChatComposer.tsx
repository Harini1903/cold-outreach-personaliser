import type { ChangeEvent, DragEvent, FormEvent, KeyboardEvent, RefObject } from 'react';
import type { EmailTone } from '../../types/outreach';
import type { ComposerPanel, ProspectDraft, SenderProfile } from '../../types/dashboard';
import type { CsvValidationResult } from '../../utils/emailParser';
import ComposerToolbar from './ComposerToolbar';
import CsvAttachmentChip from './CsvAttachmentChip';
import ProspectPanel from './ProspectPanel';
import SenderPanel from './SenderPanel';

interface ChatComposerProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  isDraggingCsv: boolean;
  csvFile: File | null;
  csvValidation: CsvValidationResult | null;
  activePanel: ComposerPanel;
  promptInput: string;
  prospect: ProspectDraft;
  sender: SenderProfile;
  senderComplete: boolean;
  prospectCount: number;
  tone: EmailTone;
  isSubmitting: boolean;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: DragEvent<HTMLDivElement>) => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onOpenFilePicker: () => void;
  onRemoveCsv: () => void;
  onPromptChange: (value: string) => void;
  onPromptKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  onProspectChange: <K extends keyof ProspectDraft>(key: K, value: ProspectDraft[K]) => void;
  onSenderChange: <K extends keyof SenderProfile>(key: K, value: SenderProfile[K]) => void;
  onClosePanel: () => void;
  onTogglePanel: (panel: Exclude<ComposerPanel, 'none'>) => void;
  onToneChange: (tone: EmailTone) => void;
  onSubmit: (e: FormEvent) => void;
}

export default function ChatComposer(props: ChatComposerProps) {
  const borderClass = props.isDraggingCsv ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200';
  return (
    <div
      onDragOver={props.onDragOver}
      onDragLeave={props.onDragLeave}
      onDrop={props.onDrop}
      className={`shrink-0 rounded-2xl border bg-white shadow-sm transition-colors ${borderClass}`}
    >
      <input ref={props.fileInputRef} type="file" accept=".csv,text/csv" onChange={props.onFileChange} className="sr-only" />
      <form onSubmit={props.onSubmit} className="p-3.5 space-y-2.5">
        {props.activePanel === 'prospect' && !props.csvFile && (
          <ProspectPanel prospect={props.prospect} onChange={props.onProspectChange} onClose={props.onClosePanel} />
        )}
        {props.activePanel === 'sender' && !props.csvFile && (
          <SenderPanel sender={props.sender} onChange={props.onSenderChange} onClose={props.onClosePanel} />
        )}
        {props.csvFile ? (
          <CsvAttachmentChip file={props.csvFile} validation={props.csvValidation} onRemove={props.onRemoveCsv} />
        ) : (
          <textarea
            rows={2}
            value={props.promptInput}
            onChange={(e) => props.onPromptChange(e.target.value)}
            onKeyDown={props.onPromptKeyDown}
            placeholder="Message outreach assistant (e.g. Write to Aarav Mehta, VP of Sales at FinStack about booking a 15-min demo) — or drop a CSV here"
            aria-label="Outreach prompt"
            className="block w-full resize-none border-0 bg-transparent px-1 py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
        )}
        <ComposerToolbar
          hasCsv={Boolean(props.csvFile)}
          csvValid={Boolean(props.csvValidation?.valid)}
          activePanel={props.activePanel}
          prospectCount={props.prospectCount}
          senderName={props.sender.sender_name}
          senderComplete={props.senderComplete}
          tone={props.tone}
          isSubmitting={props.isSubmitting}
          onAttachCsv={props.onOpenFilePicker}
          onTogglePanel={props.onTogglePanel}
          onToneChange={props.onToneChange}
        />
      </form>
    </div>
  );
}
