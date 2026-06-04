import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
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
    buttonClass: 'bg-[#BE123C] hover:bg-[#9F1239] text-white',
  },
  warning: {
    icon: <AlertTriangle className="w-5 h-5" />,
    iconClass: 'bg-[#FFF8E6] text-[#A0761B] border-[#EFD991]',
    buttonClass: 'bg-[#A0761B] hover:bg-[#805E16] text-white',
  },
  success: {
    icon: <CheckCircle2 className="w-5 h-5" />,
    iconClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
    buttonClass: 'bg-[#15803D] hover:bg-[#166534] text-white',
  },
  default: {
    icon: <AlertTriangle className="w-5 h-5" />,
    iconClass: 'bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]',
    buttonClass: 'bg-[#9B4D6B] hover:bg-[#7C3254] text-white',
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
        <div className="w-full max-w-md rounded-2xl border border-[#E8D5C4] bg-white shadow-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8D5C4] flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${style.iconClass}`}>
                {style.icon}
              </div>

              <div>
                <h3 className="text-lg font-bold text-[#2D1A1A]">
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
              className="p-2 rounded-xl text-[#5C3A3A] hover:bg-[#F9F1F5] disabled:opacity-60"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-4 bg-[#FFFDFB] flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <button
              type="button"
              onClick={requestClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-[#E8D5C4] bg-white text-[#5C3A3A] hover:bg-[#F9F1F5] font-semibold text-sm disabled:opacity-60"
            >
              {cancelLabel}
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`px-4 py-2.5 rounded-xl font-semibold text-sm disabled:opacity-60 ${style.buttonClass}`}
            >
              {loading ? 'Aguarde...' : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </AdminModalOverlay>
  );
}
