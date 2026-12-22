import { useState } from 'react';
import { AlertCircle, CheckCircle2, Send } from 'lucide-react';
import AuthForm from '../components/auth/AuthForm';
import OAuthButton from '../components/auth/OAuthButton';
import { useAuth } from '../hooks/useAuth';
import type { AuthMode } from '../types/auth';

function BrandPanel() {
  return (
    <div className="hidden lg:flex lg:w-[44%] flex-col justify-between bg-[#0B162C] p-10 text-slate-200">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
          <Send className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="font-display text-sm font-semibold tracking-tight text-white">
          Cold Outreach Personaliser
        </span>
      </div>

      <div className="max-w-md space-y-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-white leading-tight">
          Personalized B2B outreach, ready to send.
        </h1>
        <p className="text-sm leading-relaxed text-slate-300">
          Draft tailored emails, process prospect CSV batches, review generation history, and schedule follow-up meetings in one workspace.
        </p>
      </div>

      <p className="text-xs text-slate-400">
        Sign in with your account or Google to open your workspace.
      </p>
    </div>
  );
}

function ModeToggle({
  mode,
  onChange,
}: {
  mode: AuthMode;
  onChange: (next: AuthMode) => void;
}) {
  const base =
    'flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600';
  return (
    <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'login'}
        onClick={() => onChange('login')}
        className={`${base} ${mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
      >
        Sign in
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'signup'}
        onClick={() => onChange('signup')}
        className={`${base} ${mode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
      >
        Create account
      </button>
    </div>
  );
}

export default function AuthPage() {
  const { login, register, isConfigured } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleModeChange = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (values: { name: string; email: string; password: string }) => {
    setError('');
    setNotice('');
    setIsSubmitting(true);
    try {
      if (mode === 'signup') {
        const result = await register(values.name, values.email, values.password);
        if (result.needsEmailConfirmation) {
          setNotice('Check your email to confirm your account, then sign in.');
        }
      } else {
        await login(values.email, values.password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <BrandPanel />

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Send className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-semibold tracking-tight text-slate-900">
            Cold Outreach Personaliser
          </span>
        </div>

        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              {mode === 'signup' ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'signup'
                ? 'Start generating personalized cold outreach emails.'
                : 'Sign in to continue to your outreach workspace.'}
            </p>
          </div>

          <ModeToggle mode={mode} onChange={handleModeChange} />

          <div className="mt-5">
            <OAuthButton mode={mode} disabled={isSubmitting || !isConfigured} onError={setError} />
            {!isConfigured && (
              <p className="mt-2 text-xs text-amber-700">
                Add <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
                <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> to enable sign-in.
              </p>
            )}
          </div>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-400">or with email</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          {notice && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <AuthForm mode={mode} isSubmitting={isSubmitting || !isConfigured} onSubmit={handleSubmit} />
        </div>
      </main>
    </div>
  );
}
