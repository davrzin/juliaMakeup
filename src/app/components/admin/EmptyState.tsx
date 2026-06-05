import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon: ReactNode;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  secondaryActionLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <div className="admin-empty-state rounded-[28px] border border-[#E8D5C4] bg-white p-7 text-center shadow-sm sm:p-9">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F9F1F5] text-[#9B4D6B] shadow-inner">
        {icon}
      </div>

      <h3 className="text-lg font-extrabold text-[#2D1A1A] sm:text-xl">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5C3A3A]/68">
        {description}
      </p>

      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center justify-center rounded-xl bg-[#9B4D6B] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#7C3254] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
            >
              {actionLabel}
            </button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="inline-flex items-center justify-center rounded-xl border border-[#E8D5C4] bg-white px-5 py-2.5 text-sm font-bold text-[#5C3A3A] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C9A84C]/70 hover:bg-[#FFF8F4] focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/25"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface CompactEmptyStateProps {
  title: string;
  description?: string;
  icon: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function CompactEmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  className = '',
}: CompactEmptyStateProps) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-[#E8D5C4] bg-[#FFFDFB] p-5 text-center ${className}`}
    >
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F9F1F5] text-[#9B4D6B]">
        {icon}
      </div>

      <h3 className="text-sm font-extrabold text-[#2D1A1A] sm:text-base">
        {title}
      </h3>

      {description && (
        <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-[#5C3A3A]/60 sm:text-sm">
          {description}
        </p>
      )}

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center justify-center rounded-xl border border-[#E8D5C4] bg-white px-4 py-2 text-xs font-bold text-[#5C3A3A] transition-all hover:-translate-y-0.5 hover:border-[#C9A84C]/70 hover:bg-[#FFF8F4] focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/25"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
