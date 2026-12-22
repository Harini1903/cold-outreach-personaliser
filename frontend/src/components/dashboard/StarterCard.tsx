interface StarterCardProps {
  title: string;
  description: string;
  hoverClassName: string;
  onClick: () => void;
}

export default function StarterCard({
  title,
  description,
  hoverClassName,
  onClick,
}: StarterCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border border-slate-200 bg-white p-3.5 ${hoverClassName} transition-colors`}
    >
      <p className="text-xs font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{description}</p>
    </button>
  );
}
