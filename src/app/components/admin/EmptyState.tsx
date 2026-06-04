import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  icon: ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-8 text-center">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F9F1F5] text-[#9B4D6B] flex items-center justify-center mb-4">
        {icon}
      </div>

      <h3 className="text-lg font-bold text-[#2D1A1A] mb-2">
        {title}
      </h3>

      <p className="text-sm text-[#5C3A3A]/70 max-w-md mx-auto mb-5">
        {description}
      </p>

      <button
        type="button"
        onClick={onAction}
        className="px-5 py-2.5 bg-[#9B4D6B] text-white rounded-xl hover:bg-[#7C3254] text-sm font-semibold"
      >
        {actionLabel}
      </button>
    </div>
  );
}