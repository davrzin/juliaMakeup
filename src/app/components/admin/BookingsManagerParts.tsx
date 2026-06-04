import type { ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  children: ReactNode;
}

export function FormField({ label, children }: FormFieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium mb-2 text-[#2D1A1A]">
        {label}
      </label>

      {children}
    </div>
  );
}

interface FilterSectionProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function FilterSection({ title, description, children }: FilterSectionProps) {
  return (
    <section className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
      <div className="mb-4">
        <h4 className="font-bold text-[#2D1A1A]">
          {title}
        </h4>

        <p className="text-xs text-[#5C3A3A]/55 mt-1">
          {description}
        </p>
      </div>

      {children}
    </section>
  );
}

interface QuickFilterButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  icon?: ReactNode;
  variant?: 'default' | 'warning' | 'danger' | 'purple' | 'dark';
}

export function QuickFilterButton({
  label,
  active,
  onClick,
  icon,
  variant = 'default',
}: QuickFilterButtonProps) {
  const activeClass = {
    default: 'bg-[#9B4D6B] text-white border-[#9B4D6B]',
    warning: 'bg-[#A0761B] text-white border-[#A0761B]',
    danger: 'bg-[#BE123C] text-white border-[#BE123C]',
    purple: 'bg-[#7C3AED] text-white border-[#7C3AED]',
    dark: 'bg-[#2D1A1A] text-white border-[#2D1A1A]',
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors flex items-center gap-1 ${
        active
          ? activeClass
          : 'bg-white border-[#E8D5C4] text-[#5C3A3A] hover:bg-[#F9F1F5]'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

interface MiniFilterButtonProps {
  label: string;
  onClick: () => void;
}

export function MiniFilterButton({ label, onClick }: MiniFilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-3 py-2 rounded-xl bg-white border border-[#E8D5C4] hover:bg-[#F9F1F5] text-sm font-medium text-[#5C3A3A]"
    >
      {label}
    </button>
  );
}

interface DetailsBoxProps {
  label: string;
  value: string;
  className?: string;
}

export function DetailsBox({ label, value, className = '' }: DetailsBoxProps) {
  return (
    <div className={`p-3 bg-[#FFFDFB] rounded-xl border border-[#E8D5C4] ${className}`}>
      <p className="text-[#5C3A3A]/55 text-xs">{label}</p>
      <p className="font-semibold text-[#2D1A1A] break-words">{value}</p>
    </div>
  );
}

export function BookingsSkeleton() {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex-1">
              <div className="h-5 w-36 bg-[#F9F1F5] rounded animate-pulse mb-3" />
              <div className="h-3 w-28 bg-[#F9F1F5] rounded animate-pulse" />
            </div>

            <div className="h-5 w-24 bg-[#F9F1F5] rounded animate-pulse" />
          </div>

          <div className="space-y-3 mb-5">
            <div className="h-3 w-full bg-[#F9F1F5] rounded animate-pulse" />
            <div className="h-3 w-4/5 bg-[#F9F1F5] rounded animate-pulse" />
            <div className="h-16 w-full bg-[#F9F1F5] rounded-xl animate-pulse" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="h-10 rounded-xl bg-[#F9F1F5] animate-pulse" />
            <div className="h-10 rounded-xl bg-[#F9F1F5] animate-pulse" />
            <div className="h-10 rounded-xl bg-[#F9F1F5] animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}