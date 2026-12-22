import { useState } from 'react';
import { EMPTY_PROSPECT } from '../constants/dashboard';
import type { EmailTone } from '../types/outreach';
import type {
  ComposerPanel,
  ProspectDraft,
  SenderProfile,
  StarterPromptPreset,
} from '../types/dashboard';
import {
  countFilledProspectFields,
  isSenderComplete,
  loadSavedSender,
  saveSenderProfile,
} from '../utils/dashboard';

export function useComposerFields(clearCsvAttachment: () => void) {
  const [activePanel, setActivePanel] = useState<ComposerPanel>('none');
  const [promptInput, setPromptInput] = useState('');
  const [prospect, setProspect] = useState<ProspectDraft>(EMPTY_PROSPECT);
  const [tone, setTone] = useState<EmailTone>('Professional');
  const [sender, setSender] = useState<SenderProfile>(loadSavedSender);

  function updateProspectField<K extends keyof ProspectDraft>(key: K, value: ProspectDraft[K]) {
    setProspect((prev) => ({ ...prev, [key]: value }));
  }

  function updateSenderField<K extends keyof SenderProfile>(key: K, value: SenderProfile[K]) {
    setSender((prev) => {
      const next = { ...prev, [key]: value };
      saveSenderProfile(next);
      return next;
    });
  }

  function togglePanel(panel: Exclude<ComposerPanel, 'none'>) {
    setActivePanel((curr) => (curr === panel ? 'none' : panel));
  }

  function applyStarterPrompt(preset: StarterPromptPreset) {
    clearCsvAttachment();
    setPromptInput(preset.prompt);
    setProspect({ name: preset.name, jobTitle: preset.title, company: preset.company, goal: preset.goal });
    setTone(preset.tone);
  }

  function resetDraft() {
    setPromptInput('');
    setProspect(EMPTY_PROSPECT);
    setActivePanel('none');
  }

  return {
    activePanel, promptInput, prospect, tone, sender,
    senderComplete: isSenderComplete(sender),
    prospectCount: countFilledProspectFields(prospect),
    setPromptInput, setTone, setActivePanel, togglePanel,
    updateProspectField, updateSenderField, applyStarterPrompt, resetDraft,
  };
}
