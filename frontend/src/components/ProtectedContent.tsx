import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';

interface ProtectedContentProps {
  isReady: boolean;
  isLoading?: boolean;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Guards integration-dependent panels (such as Google Calendar tools or event scheduling)
 * and presents an explicit connection prompt when the integration is not yet active.
 */
export default function ProtectedContent({
  isReady,
  isLoading = false,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  fallback,
  children,
}: ProtectedContentProps) {
  if (isLoading) {
    return <>{fallback ?? null}</>;
  }

  if (!isReady) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-2xs">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
          {title}
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
          {description}
        </p>
        {actionLabel && (onAction || actionTo) && (
          <div className="mt-5">
            {onAction ? (
              <button
                type="button"
                onClick={onAction}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <span>{actionLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <Link
                to={actionTo ?? '/'}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <span>{actionLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
