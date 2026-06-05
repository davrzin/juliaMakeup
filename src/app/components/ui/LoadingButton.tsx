import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface LoadingButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingLabel?: string;
  leadingIcon?: ReactNode;
  children: ReactNode;
}

export function LoadingButton({
  loading = false,
  loadingLabel = 'Aguarde...',
  leadingIcon,
  children,
  disabled,
  className = '',
  type = 'button',
  ...props
}: LoadingButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        leadingIcon
      )}
      <span>{loading ? loadingLabel : children}</span>
    </button>
  );
}
