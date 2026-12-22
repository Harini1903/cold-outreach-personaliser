import { useState, type Dispatch, type SetStateAction } from 'react';
import { outreachApi } from '../services/api';
import type { ThreadEntry } from '../types/dashboard';
import { createCsvEntry, toErrorMessage, updateCsvEntry } from '../utils/thread';
import { useNotification } from './useNotification';

interface UseCsvBatchSubmitOptions {
  setThread: Dispatch<SetStateAction<ThreadEntry[]>>;
  setIsSubmitting: Dispatch<SetStateAction<boolean>>;
  onSuccess: () => void;
}

export function useCsvBatchSubmit({
  setThread,
  setIsSubmitting,
  onSuccess,
}: UseCsvBatchSubmitOptions) {
  const { notify } = useNotification();

  async function submitCsvBatch(file: File, rowCount: number, onComplete: () => void) {
    const entryId = `csv-${Date.now()}`;
    setIsSubmitting(true);
    setThread((prev) => [...prev, createCsvEntry(entryId, file, rowCount)]);

    try {
      const res = await outreachApi.generateBatch(file, (uploadPercent) => {
        setThread((prev) => updateCsvEntry(prev, entryId, { uploadPercent }));
      });
      const downloadUrl = URL.createObjectURL(res.blob);
      setThread((prev) =>
        updateCsvEntry(prev, entryId, {
          status: 'success',
          downloadUrl,
          outputFilename: res.filename,
          outputSize: res.blob.size,
        })
      );
      onComplete();
      onSuccess();
      notify({
        type: 'success',
        title: 'Batch CSV ready',
        message: `${res.filename} is ready to download.`,
      });
    } catch (error) {
      const message = toErrorMessage(error, 'Bulk CSV generation failed.');
      setThread((prev) => updateCsvEntry(prev, entryId, { status: 'error', error: message }));
      notify({ type: 'error', title: 'Batch failed', message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return { submitCsvBatch };
}
