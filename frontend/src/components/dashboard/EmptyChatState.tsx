import { Send } from 'lucide-react';
import { STARTER_PROMPTS } from '../../constants/dashboard';
import type { StarterPromptPreset } from '../../types/dashboard';
import { useAuth } from '../../hooks/useAuth';
import { getFirstName } from '../../utils/auth';
import StarterCard from './StarterCard';

interface EmptyChatStateProps {
  onSelectPreset: (preset: StarterPromptPreset) => void;
  onUploadCsv: () => void;
}

export default function EmptyChatState({
  onSelectPreset,
  onUploadCsv,
}: EmptyChatStateProps) {
  const { user } = useAuth();
  const firstName = getFirstName(user?.name);

  return (
    <div className="flex h-full flex-col items-center justify-center text-center px-2">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B162C] text-white shadow-xs">
        <Send className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-slate-900">
        Hi {firstName}, what would you like to send?
      </h2>
      <p className="mt-1.5 max-w-lg text-sm text-slate-600 leading-relaxed">
        Type a prompt describing your prospect, or attach a CSV file to generate personalized emails in bulk.
      </p>

      <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3 text-left">
        {STARTER_PROMPTS.map((preset) => (
          <StarterCard
            key={preset.id}
            title={preset.cardTitle}
            description={preset.cardDescription}
            hoverClassName="hover:border-blue-300 hover:bg-blue-50/30"
            onClick={() => onSelectPreset(preset)}
          />
        ))}
        <StarterCard
          title="Upload prospect CSV"
          description="Attach a CSV file and download personalized emails for all rows."
          hoverClassName="hover:border-indigo-300 hover:bg-indigo-50/30"
          onClick={onUploadCsv}
        />
      </div>
    </div>
  );
}
