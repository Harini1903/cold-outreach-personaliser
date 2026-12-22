import type { EmailTone } from '../types/outreach';
import type {
  ProspectDraft,
  SenderProfile,
  StarterPromptPreset,
} from '../types/dashboard';

export const SENDER_STORAGE_KEY = 'cold_outreach_sender_profile';

export const EMAIL_TONES: EmailTone[] = [
  'Professional',
  'Friendly',
  'Persuasive',
  'Formal',
  'Casual',
];

export const DEFAULT_SENDER: SenderProfile = {
  sender_name: 'Harini',
  sender_designation: '',
  sender_company: '',
  product_description: '',
};

export const EMPTY_PROSPECT: ProspectDraft = {
  name: '',
  jobTitle: '',
  company: '',
  goal: '',
};

export const STARTER_PROMPTS: StarterPromptPreset[] = [
  {
    id: 'revops',
    cardTitle: 'Draft for VP of RevOps',
    cardDescription: 'Fill a sample prompt for a B2B revenue leader.',
    prompt:
      'Write to Aarav Mehta, VP of Revenue Operations at FinStack Cloud. Scaling mid-market B2B payments team across APAC; posted about SDR productivity.',
    name: 'Aarav Mehta',
    title: 'VP of Revenue Operations',
    company: 'FinStack Cloud',
    goal: 'Book a 20-minute discovery call',
    tone: 'Professional',
  },
  {
    id: 'growth',
    cardTitle: 'Growth leader pitch',
    cardDescription: 'Persuasive cold outreach for a product-led SaaS team.',
    prompt:
      'Write a persuasive outreach email to Elena Rostova, Head of Growth at MetricPulse, who recently launched a self-serve analytics tier.',
    name: 'Elena Rostova',
    title: 'Head of Growth',
    company: 'MetricPulse',
    goal: 'Introduce automated outbound personalization',
    tone: 'Persuasive',
  },
];
