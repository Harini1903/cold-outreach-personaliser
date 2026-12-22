import { Link } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface EmailResponseErrorProps {
  error?: string;
  onRetry: () => void;
}

export default function EmailResponseError({
  error,
  onRetry,
}: EmailResponseErrorProps) {
  return (
    <div className="flex items-start gap-3 p-5 text-sm text-red-900 bg-red-50/50">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
      <div className="space-y-2">
        <p className="font-medium">Could not generate email</p>
        <p className="text-red-800">{error}</p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 underline underline-offset-2"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
          <Link to="/settings" className="text-xs font-semibold text-blue-700 underline underline-offset-2">
            Check Backend Settings
          </Link>
        </div>
      </div>
    </div>
  );
}
