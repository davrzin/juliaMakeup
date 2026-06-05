import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface SegmentedTabsOption {
  value: string;
  label: string;
}

interface SegmentedTabsProps {
  options: SegmentedTabsOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

const notifySoftTransition = () => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('jumakeup:soft-transition'));
};

/**
 * Barra de abas segmentada com pill deslizante.
 * Também dispara uma transição leve para suavizar trocas internas de conteúdo,
 * sem usar View Transitions API e sem criar piscadas.
 */
export function SegmentedTabs({ options, value, onChange, className = '' }: SegmentedTabsProps) {
  const groupId = useId();
  const reduceMotion = useReducedMotion();

  const handleChange = (nextValue: string) => {
    if (nextValue === value) return;

    if (!reduceMotion) {
      notifySoftTransition();
    }

    onChange(nextValue);
  };

  return (
    <div
      role="tablist"
      className={`inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#E8D5C4] bg-[#F9F1F5] p-1 ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => handleChange(option.value)}
            className={`relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9B4D6B]/40 sm:text-sm ${
              active ? 'text-white' : 'text-[#5C3A3A] hover:text-[#9B4D6B]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`${groupId}-pill`}
                className="absolute inset-0 rounded-full bg-[#9B4D6B] shadow-sm"
                transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              />
            )}
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
