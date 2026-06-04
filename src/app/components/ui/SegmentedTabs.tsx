import { useId } from 'react';
import { motion } from 'motion/react';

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

/**
 * Barra de abas segmentada com "pill" deslizante (Estilo 1).
 * Padrão visual único de filtros/abas do painel.
 * O fundo ativo desliza suavemente entre as opções (motion layoutId).
 */
export function SegmentedTabs({ options, value, onChange, className = '' }: SegmentedTabsProps) {
  // id único por instância para os pills de barras diferentes não interferirem
  const groupId = useId();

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
            onClick={() => onChange(option.value)}
            className={`relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9B4D6B]/40 ${
              active ? 'text-white' : 'text-[#5C3A3A] hover:text-[#9B4D6B]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`${groupId}-pill`}
                className="absolute inset-0 rounded-full bg-[#9B4D6B] shadow-sm"
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              />
            )}
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
