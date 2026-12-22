import LoadingSpinner from '../Loading';

interface CsvProgressPanelProps {
  uploadPercent: number;
}

export default function CsvProgressPanel({
  uploadPercent,
}: CsvProgressPanelProps) {
  const label =
    uploadPercent < 100
      ? 'Uploading CSV...'
      : 'Generating batch outreach emails...';

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <LoadingSpinner label={label} size="sm" />
        <span className="font-mono text-xs tabular-nums text-slate-500">
          {uploadPercent}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full bg-blue-600 transition-all duration-200"
          style={{ width: `${Math.max(uploadPercent, 10)}%` }}
        />
      </div>
    </div>
  );
}
