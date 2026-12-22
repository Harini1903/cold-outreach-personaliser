import { useState } from 'react';
import { outreachApi } from '../services/api';
import type { GenerateEmailPayload } from '../types/outreach';
import type { ThreadEntry } from '../types/dashboard';
import { createEmailEntry, toErrorMessage, updateEmailEntry } from '../utils/thread';
import { useCsvBatchSubmit } from './useCsvBatchSubmit';
import { useNotification } from './useNotification';
import { useThreadEffects } from './useThreadEffects';

interface UseDashboardThreadOptions {
  onSuccess: (refreshHistory: boolean) => void;
}

export function useDashboardThread({ onSuccess }: UseDashboardThreadOptions) {
  const { notify } = useNotification();
  const [thread, setThread] = useState<ThreadEntry[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const threadEndRef = useThreadEffects(thread);

  const { submitCsvBatch } = useCsvBatchSubmit({
    setThread,
    setIsSubmitting,
    onSuccess: () => onSuccess(false),
  });

  async function submitEmailGeneration(payload: GenerateEmailPayload, promptText: string) {
    const entryId = `email-${Date.now()}`;
    setIsSubmitting(true);
    setThread((prev) => [...prev, createEmailEntry(entryId, promptText, payload)]);

    try {
      const result = await outreachApi.generateEmail(payload);
      setThread((prev) => updateEmailEntry(prev, entryId, { status: 'success', result }));
      onSuccess(true);
    } catch (error) {
      const message = toErrorMessage(error, 'Unable to reach the backend to generate this email.');
      setThread((prev) => updateEmailEntry(prev, entryId, { status: 'error', error: message }));
      notify({ type: 'error', title: 'Generation failed', message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return {
    thread,
    isSubmitting,
    threadEndRef,
    submitEmailGeneration,
    submitCsvBatch,
    clearThread: () => setThread([]),
  };
}
