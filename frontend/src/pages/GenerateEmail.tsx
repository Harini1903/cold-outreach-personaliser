import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Eraser, Mail, MailPlus } from 'lucide-react';
import EmailPreview from '../components/EmailPreview';
import LoadingSpinner from '../components/Loading';
import { useNotification } from '../hooks/useNotification';
import { ApiClientError, outreachApi } from '../services/api';
import type { EmailTone, GenerateEmailPayload, GenerateEmailResult } from '../types/outreach';

const TONE_OPTIONS: EmailTone[] = [
  'Professional',
  'Friendly',
  'Persuasive',
  'Formal',
  'Casual',
];

const INITIAL_FORM: GenerateEmailPayload = {
  name: '',
  job_title: '',
  company: '',
  profile_summary: '',
  goal: '',
  tone: 'Professional',
  product_description: '',
  sender_name: '',
  sender_designation: '',
  sender_company: '',
};

type FormErrors = Partial<Record<keyof GenerateEmailPayload, string>>;

const REQUIRED_FIELDS: Array<{ key: keyof GenerateEmailPayload; label: string }> = [
  { key: 'name', label: 'Prospect Name' },
  { key: 'job_title', label: 'Job Title' },
  { key: 'company', label: 'Company Name' },
  { key: 'profile_summary', label: 'Profile Summary' },
  { key: 'goal', label: 'Outreach Goal' },
  { key: 'tone', label: 'Email Tone' },
  { key: 'product_description', label: 'Product/Service Description' },
  { key: 'sender_name', label: 'Sender Name' },
  { key: 'sender_designation', label: 'Sender Designation' },
  { key: 'sender_company', label: 'Sender Company' },
];

export default function GenerateEmail() {
  const navigate = useNavigate();
  const { notify } = useNotification();

  const [formData, setFormData] = useState<GenerateEmailPayload>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<GenerateEmailResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function updateField<K extends keyof GenerateEmailPayload>(
    key: K,
    value: GenerateEmailPayload[K]
  ) {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function validateForm(): boolean {
    const nextErrors: FormErrors = {};
    for (const field of REQUIRED_FIELDS) {
      if (!String(formData[field.key] ?? '').trim()) {
        nextErrors[field.key] = `${field.label} is required.`;
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function runGeneration() {
    if (!validateForm()) {
      notify({
        type: 'warning',
        title: 'Incomplete prospect details',
        message: 'Please fill in all required fields before generating.',
      });
      return;
    }

    setIsGenerating(true);
    setSubmitError(null);

    try {
      const cleanedPayload: GenerateEmailPayload = {
        name: formData.name.trim(),
        job_title: formData.job_title.trim(),
        company: formData.company.trim(),
        profile_summary: formData.profile_summary.trim(),
        goal: formData.goal.trim(),
        tone: formData.tone,
        product_description: formData.product_description.trim(),
        sender_name: formData.sender_name.trim(),
        sender_designation: formData.sender_designation.trim(),
        sender_company: formData.sender_company.trim(),
      };

      const generated = await outreachApi.generateEmail(cleanedPayload);
      setResult(generated);
      notify({
        type: 'success',
        title: 'Email generated',
        message: `Personalized outreach drafted via ${generated.aiProvider}.`,
      });
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to generate the email right now. Please try again.';
      setSubmitError(message);
      notify({
        type: 'error',
        title: 'Generation failed',
        message,
      });
    } finally {
      setIsGenerating(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runGeneration();
  }

  function handleClear() {
    setFormData(INITIAL_FORM);
    setErrors({});
    setSubmitError(null);
  }

  function handleScheduleFollowUp() {
    if (!result) return;
    navigate('/calendar', {
      state: {
        emailHistoryId: result.historyId,
        prospectName: formData.name.trim(),
        company: formData.company.trim(),
        subject: result.parsed.subject,
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900">
          Generate Personalized Cold Email
        </h2>
        <p className="text-sm text-slate-600">
          Enter prospect, outreach, and sender context to generate a tailored subject line, email body, and follow-up message.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left Column: Prospect Information Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="xl:col-span-6 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-6"
        >
          {/* Prospect Details */}
          <fieldset className="space-y-4">
            <legend className="font-display text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2 w-full">
              Prospect Details
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="name"
                label="Prospect Name"
                required
                value={formData.name}
                error={errors.name}
                placeholder="e.g. Aarav Mehta"
                onChange={(val) => updateField('name', val)}
              />
              <FormField
                id="job_title"
                label="Job Title"
                required
                value={formData.job_title}
                error={errors.job_title}
                placeholder="e.g. VP of Revenue Operations"
                onChange={(val) => updateField('job_title', val)}
              />
            </div>

            <FormField
              id="company"
              label="Company Name"
              required
              value={formData.company}
              error={errors.company}
              placeholder="e.g. FinStack Cloud"
              onChange={(val) => updateField('company', val)}
            />

            <FormTextArea
              id="profile_summary"
              label="Profile Summary"
              required
              rows={3}
              value={formData.profile_summary}
              error={errors.profile_summary}
              placeholder="Recent role changes, company initiatives, LinkedIn summary, or pain points..."
              onChange={(val) => updateField('profile_summary', val)}
            />
          </fieldset>

          {/* Outreach Details */}
          <fieldset className="space-y-4">
            <legend className="font-display text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2 w-full">
              Outreach Details
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="goal"
                label="Outreach Goal"
                required
                value={formData.goal}
                error={errors.goal}
                placeholder="e.g. Book a 20-min discovery call"
                onChange={(val) => updateField('goal', val)}
              />

              <div>
                <label
                  htmlFor="tone"
                  className="block text-sm font-medium text-slate-700"
                >
                  Email Tone <span className="text-red-600">*</span>
                </label>
                <select
                  id="tone"
                  value={formData.tone}
                  onChange={(e) => updateField('tone', e.target.value as EmailTone)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {TONE_OPTIONS.map((tone) => (
                    <option key={tone} value={tone}>
                      {tone}
                    </option>
                  ))}
                </select>
                {errors.tone && (
                  <p className="mt-1 text-xs text-red-600">{errors.tone}</p>
                )}
              </div>
            </div>

            <FormTextArea
              id="product_description"
              label="Product/Service Description"
              required
              rows={3}
              value={formData.product_description}
              error={errors.product_description}
              placeholder="Briefly describe what your product or service solves and its core value proposition..."
              onChange={(val) => updateField('product_description', val)}
            />
          </fieldset>

          {/* Sender Details */}
          <fieldset className="space-y-4">
            <legend className="font-display text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2 w-full">
              Sender Details
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                id="sender_name"
                label="Sender Name"
                required
                value={formData.sender_name}
                error={errors.sender_name}
                placeholder="e.g. Priya Sharma"
                onChange={(val) => updateField('sender_name', val)}
              />
              <FormField
                id="sender_designation"
                label="Sender Designation"
                required
                value={formData.sender_designation}
                error={errors.sender_designation}
                placeholder="e.g. Account Executive"
                onChange={(val) => updateField('sender_designation', val)}
              />
              <FormField
                id="sender_company"
                label="Sender Company"
                required
                value={formData.sender_company}
                error={errors.sender_company}
                placeholder="e.g. OutreachFlow"
                onChange={(val) => updateField('sender_company', val)}
              />
            </div>
          </fieldset>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleClear}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Eraser className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Clear Form</span>
            </button>

            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {isGenerating ? (
                <LoadingSpinner label="Generating..." size="sm" />
              ) : (
                <>
                  <MailPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Generate Email</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Column: Generated Email Preview */}
        <div className="xl:col-span-6 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
              <div>
                <p className="font-medium">Unable to generate email</p>
                <p className="mt-0.5 text-red-800">{submitError}</p>
              </div>
            </div>
          )}

          {isGenerating && !result ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-2xs space-y-5">
              <LoadingSpinner label="Generating personalized email and follow-up..." />
              <div className="space-y-3">
                <div className="h-4 w-2/3 rounded bg-slate-200/80 animate-pulse" />
                <div className="h-4 w-full rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-11/12 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-5/6 rounded bg-slate-100 animate-pulse" />
              </div>
            </div>
          ) : result ? (
            <EmailPreview
              subject={result.parsed.subject}
              body={result.parsed.body}
              followUp={result.parsed.followUp}
              aiProvider={result.aiProvider}
              aiModel={result.aiModel}
              historyId={result.historyId}
              prospectName={formData.name}
              company={formData.company}
              isRegenerating={isGenerating}
              onRegenerate={() => void runGeneration()}
              onScheduleFollowUp={handleScheduleFollowUp}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-2xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Mail className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                Generated Email Preview
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 leading-relaxed">
                Complete the prospect and outreach form on the left and click Generate Email. Your tailored subject line, email body, follow-up message, and AI provider metadata will appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FormFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  required?: boolean;
  error?: string;
  onChange: (value: string) => void;
}

function FormField({
  id,
  label,
  value,
  placeholder,
  required,
  error,
  onChange,
}: FormFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        className={`mt-1.5 block w-full rounded-lg border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
            : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20'
        }`}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

interface FormTextAreaProps extends FormFieldProps {
  rows: number;
}

function FormTextArea({
  id,
  label,
  value,
  placeholder,
  rows,
  required,
  error,
  onChange,
}: FormTextAreaProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        className={`mt-1.5 block w-full rounded-lg border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
            : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20'
        }`}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
