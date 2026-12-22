import { User } from 'lucide-react';
import type { GenerateEmailPayload } from '../../types/outreach';

interface EmailPromptBubbleProps {
  payload: GenerateEmailPayload;
  promptText: string;
}

export default function EmailPromptBubble({
  payload,
  promptText,
}: EmailPromptBubbleProps) {
  return (
    <div className="flex justify-end">
      <div className="max-w-2xl rounded-2xl rounded-br-sm bg-[#0B162C] px-4 py-3 text-sm text-slate-100 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <User className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-medium text-white">{payload.name}</span>
          <span aria-hidden="true">·</span>
          <span>
            {payload.job_title} at {payload.company}
          </span>
          <span aria-hidden="true">·</span>
          <span>{payload.tone}</span>
        </div>
        <p className="mt-1.5 text-slate-200 leading-relaxed">{promptText}</p>
      </div>
    </div>
  );
}
