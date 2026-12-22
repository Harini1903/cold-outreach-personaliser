import { DEFAULT_SENDER, SENDER_STORAGE_KEY } from '../constants/dashboard';
import type { EmailTone, GenerateEmailPayload, GenerateEmailResult } from '../types/outreach';
import type { ProspectDraft, SenderProfile } from '../types/dashboard';

export function loadSavedSender(): SenderProfile {
  try {
    const raw = window.localStorage.getItem(SENDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SenderProfile>;
      return {
        sender_name: parsed.sender_name || 'Harini',
        sender_designation: parsed.sender_designation ?? '',
        sender_company: parsed.sender_company ?? '',
        product_description: parsed.product_description ?? '',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_SENDER;
}

export function saveSenderProfile(profile: SenderProfile): void {
  try {
    window.localStorage.setItem(SENDER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function isSenderComplete(sender: SenderProfile): boolean {
  return (
    Boolean(sender.sender_name.trim()) &&
    Boolean(sender.sender_designation.trim()) &&
    Boolean(sender.sender_company.trim()) &&
    Boolean(sender.product_description.trim())
  );
}

export function countFilledProspectFields(prospect: ProspectDraft): number {
  return [
    prospect.name,
    prospect.jobTitle,
    prospect.company,
    prospect.goal,
  ].filter((v) => v.trim()).length;
}

export function inferProspectFromPrompt(prompt: string): ProspectDraft {
  const text = prompt.trim();
  const inferred: ProspectDraft = { name: '', jobTitle: '', company: '', goal: '' };
  const fullPattern = text.match(
    /(?:write(?:\s+an?\s+email)?\s+to|email|reach\s+out\s+to|pitch)\s+([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){0,2}),\s*([^,\n]+?)\s+at\s+([A-Za-z0-9&.'\-\s]+?)(?:[,.]|\s+(?:about|to|for|regarding|goal)\b|$)/i
  );

  if (fullPattern) {
    inferred.name = fullPattern[1].trim();
    inferred.jobTitle = fullPattern[2].trim();
    inferred.company = fullPattern[3].trim();
  } else {
    const atPattern = text.match(
      /([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+)?)\s*(?:\(|,|-|\bat\b)\s*([A-Za-z0-9&.'\-\s]{2,40})/
    );
    if (atPattern) {
      inferred.name = atPattern[1].trim();
      inferred.company = atPattern[2].trim();
    }
  }

  const goalMatch = text.match(
    /(?:goal\s*:|to\s+book|to\s+schedule|about|regarding|for)\s+([^.\n]+)/i
  );
  if (goalMatch) inferred.goal = goalMatch[1].trim();
  return inferred;
}

export type ResolvedEmailDraft =
  | { ok: true; payload: GenerateEmailPayload; displayPrompt: string }
  | { ok: false; missing: 'prospect' | 'sender' };

export function resolveEmailDraft(
  promptInput: string,
  prospect: ProspectDraft,
  tone: EmailTone,
  sender: SenderProfile
): ResolvedEmailDraft {
  const trimmedPrompt = promptInput.trim();
  const inferred = trimmedPrompt ? inferProspectFromPrompt(trimmedPrompt) : null;
  const name = prospect.name.trim() || inferred?.name || '';
  const company = prospect.company.trim() || inferred?.company || '';
  const jobTitle = prospect.jobTitle.trim() || inferred?.jobTitle || '';
  const goal = prospect.goal.trim() || inferred?.goal || '';
  const summary = trimmedPrompt || `${name} (${jobTitle} at ${company})`;

  if (!name || !company) return { ok: false, missing: 'prospect' };
  if (!isSenderComplete(sender)) return { ok: false, missing: 'sender' };

  const payload: GenerateEmailPayload = {
    name,
    job_title: jobTitle || 'Decision Maker',
    company,
    profile_summary: summary,
    goal: goal || 'Schedule an introductory discovery call',
    tone,
    product_description: sender.product_description.trim(),
    sender_name: sender.sender_name.trim(),
    sender_designation: sender.sender_designation.trim(),
    sender_company: sender.sender_company.trim(),
  };
  const displayPrompt =
    trimmedPrompt ||
    `Draft a ${tone.toLowerCase()} email to ${name} (${payload.job_title} at ${company}) — ${payload.goal}`;
  return { ok: true, payload, displayPrompt };
}

export function buildCompleteEmailText(result: GenerateEmailResult): string {
  return `Subject: ${result.parsed.subject}\n\n${result.parsed.body}\n\nFollow-up:\n${result.parsed.followUp}`;
}
