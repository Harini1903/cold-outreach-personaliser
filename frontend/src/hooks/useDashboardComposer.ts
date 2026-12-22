import type { FormEvent, KeyboardEvent } from 'react';
import type { GenerateEmailPayload } from '../types/outreach';
import type { CsvValidationResult } from '../utils/emailParser';
import { resolveEmailDraft } from '../utils/dashboard';
import { useComposerFields } from './useComposerFields';
import { useNotification } from './useNotification';

interface UseDashboardComposerOptions {
  csvFile: File | null;
  csvValidation: CsvValidationResult | null;
  isSubmitting: boolean;
  clearCsvAttachment: () => void;
  submitEmailGeneration: (payload: GenerateEmailPayload, promptText: string) => Promise<void>;
  submitCsvBatch: (file: File, rowCount: number, onComplete: () => void) => Promise<void>;
}

export function useDashboardComposer(options: UseDashboardComposerOptions) {
  const { notify } = useNotification();
  const fields = useComposerFields(options.clearCsvAttachment);

  async function submitCsv() {
    if (!options.csvValidation?.valid || !options.csvFile) {
      notify({
        type: 'warning',
        title: 'CSV check required',
        message:
          options.csvValidation?.error ||
          'Please attach a valid CSV containing all 10 required columns.',
      });
      return;
    }
    await options.submitCsvBatch(
      options.csvFile,
      options.csvValidation.rowCount,
      options.clearCsvAttachment
    );
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    if (options.isSubmitting) return;
    if (options.csvFile) {
      await submitCsv();
      return;
    }
    const resolved = resolveEmailDraft(fields.promptInput, fields.prospect, fields.tone, fields.sender);
    if (!resolved.ok) {
      fields.setActivePanel(resolved.missing);
      notify({
        type: 'warning',
        title: resolved.missing === 'prospect' ? 'Add prospect name & company' : 'Complete your sender profile',
        message:
          resolved.missing === 'prospect'
            ? 'Write them in your prompt (e.g. "Email Aarav Mehta, VP Sales at FinStack...") or fill Prospect Details.'
            : 'Fill in your role, company, and product pitch once to save them.',
      });
      return;
    }
    fields.resetDraft();
    await options.submitEmailGeneration(resolved.payload, resolved.displayPrompt);
  }

  function handlePromptKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  return { ...fields, handlePromptKeyDown, handleSubmit };
}
