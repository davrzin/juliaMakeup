import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { AdminModalOverlay } from './AdminModalOverlay';

interface ConfirmActionDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'success' | 'default';
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

const toneConfig = {
  danger: {
    icon: <AlertTriangle className="w-5 h-5" />,
    iconClass: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]',
    buttonClass: 'bg-[#BE123C] hover:bg-[#9F1239] text-white shadow-[0_10px_22px_rgba(190,18,60,0.18)]',
  },
  warning: {
    icon: <AlertTriangle className="w-5 h-5" />,
    iconClass: 'bg-[#FFF8E6] text-[#A0761B] border-[#EFD991]',
    buttonClass: 'bg-[#A0761B] hover:bg-[#805E16] text-white shadow-[0_10px_22px_rgba(160,118,27,0.18)]',
  },
  success: {
    icon: <CheckCircle2 className="w-5 h-5" />,
    iconClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
    buttonClass: 'bg-[#15803D] hover:bg-[#166534] text-white shadow-[0_10px_22px_rgba(21,128,61,0.16)]',
  },
  default: {
    icon: <AlertTriangle className="w-5 h-5" />,
    iconClass: 'bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]',
    buttonClass: 'bg-[#9B4D6B] hover:bg-[#7C3254] text-white shadow-[0_10px_22px_rgba(155,77,107,0.18)]',
  },
};

export function ConfirmActionDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'default',
  loading = false,
  onClose,
  onConfirm,
}: ConfirmActionDialogProps) {
  if (!open) return null;

  const style = toneConfig[tone] ?? toneConfig.default;

  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[90]">
      {({ requestClose }) => (
        <div
          className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] rounded-[1.65rem] border border-[#E8D5C4] bg-white shadow-2xl overflow-hidden flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <div className="px-5 py-4 border-b border-[#E8D5C4] flex items-start justify-between gap-4 shrink-0 bg-white">
            <div className="flex items-start gap-3 min-w-0">
              <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${style.iconClass}`}>
                {style.icon}
              </div>

              <div className="min-w-0">
                <h3 id="confirm-dialog-title" className="text-lg font-bold text-[#2D1A1A] leading-tight">
                  {title}
                </h3>

                <div className="text-sm text-[#5C3A3A]/70 mt-1 leading-relaxed">
                  {description}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={requestClose}
              disabled={loading}
              className="p-2 rounded-xl text-[#5C3A3A] hover:bg-[#F9F1F5] active:scale-[0.98] disabled:opacity-60 transition"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-4 bg-[#FFFDFB] flex flex-col-reverse sm:flex-row gap-2 sm:justify-end shrink-0 border-t border-[#F1E3D7]">
            <button
              type="button"
              onClick={requestClose}
              disabled={loading}
              className="w-full sm:w-auto px-4 py-3 sm:py-2.5 rounded-2xl border border-[#E8D5C4] bg-white text-[#5C3A3A] hover:bg-[#F9F1F5] active:scale-[0.99] font-semibold text-sm disabled:opacity-60 transition"
            >
              {cancelLabel}
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`w-full sm:w-auto px-4 py-3 sm:py-2.5 rounded-2xl font-semibold text-sm disabled:opacity-70 active:scale-[0.99] transition inline-flex items-center justify-center gap-2 ${style.buttonClass}`}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Aguarde...' : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </AdminModalOverlay>
  );
}
