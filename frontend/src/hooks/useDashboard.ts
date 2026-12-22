import { useNavigate } from 'react-router-dom';
import type { EmailThreadEntry } from '../types/dashboard';
import { useClipboardCopy } from './useClipboardCopy';
import { useCsvAttachment } from './useCsvAttachment';
import { useDashboardComposer } from './useDashboardComposer';
import { useDashboardMeta } from './useDashboardMeta';
import { useDashboardThread } from './useDashboardThread';

export function useDashboard() {
  const navigate = useNavigate();
  const meta = useDashboardMeta();
  const copy = useClipboardCopy();
  const csv = useCsvAttachment();

  const threadState = useDashboardThread({
    onSuccess: (shouldRefreshHistory) => {
      meta.setBackendReachable(true);
      if (shouldRefreshHistory) void meta.refreshMeta();
    },
  });

  const composer = useDashboardComposer({
    csvFile: csv.csvFile,
    csvValidation: csv.csvValidation,
    isSubmitting: threadState.isSubmitting,
    clearCsvAttachment: csv.clearCsvAttachment,
    submitEmailGeneration: threadState.submitEmailGeneration,
    submitCsvBatch: threadState.submitCsvBatch,
  });

  function handleScheduleFollowUp(entry: EmailThreadEntry) {
    if (!entry.result) return;
    navigate('/calendar', {
      state: {
        emailHistoryId: entry.result.historyId,
        prospectName: entry.payload.name,
        company: entry.payload.company,
        subject: entry.result.parsed.subject,
      },
    });
  }

  return {
    meta,
    copy,
    csv,
    threadState,
    composer,
    handleScheduleFollowUp,
  };
}
