import { useEffect, useRef } from 'react';
import type { ThreadEntry } from '../types/dashboard';

export function useThreadEffects(thread: ThreadEntry[]) {
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (thread.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [thread]);

  useEffect(() => {
    return () => {
      for (const entry of thread) {
        if (entry.kind === 'csv' && entry.downloadUrl) {
          URL.revokeObjectURL(entry.downloadUrl);
        }
      }
    };
  }, [thread]);

  return threadEndRef;
}
