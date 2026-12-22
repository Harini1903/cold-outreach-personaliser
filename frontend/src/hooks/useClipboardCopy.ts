import { useState } from 'react';
import { useNotification } from './useNotification';

export function useClipboardCopy() {
  const { notify } = useNotification();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function handleCopy(text: string, key: string, label: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      notify({
        type: 'success',
        title: 'Copied',
        message: `${label} copied to clipboard.`,
        durationMs: 2200,
      });
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      notify({
        type: 'error',
        title: 'Copy unavailable',
        message: 'Clipboard access was blocked by your browser.',
      });
    }
  }

  return { copiedKey, handleCopy };
}
