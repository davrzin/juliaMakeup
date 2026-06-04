import {
  AlertCircle,
  CalendarDays,
  CheckCircle,
  Clock,
  CreditCard,
  Edit,
  Eye,
  MessageCircle,
  Phone,
} from 'lucide-react';

import { type AttendanceConfirmationStatus, type BookingRecord } from '../../../utils/api';

interface StatusBadge {
  label: string;
  className: string;
}

interface BookingCardProps {
  booking: BookingRecord;
  statusBadge: StatusBadge;
  attendanceBadgeClassName: string;
  attendanceLabel: string;
  paymentLabel: string;
  bookingDuration: number;
  reminderSent: boolean;
  formatBookingDate: (date: string) => string;
  getBookingTimeRange: (booking: BookingRecord) => string;
  formatCurrency: (value: number) => string;
  onViewDetails: () => void;
  onAdjustSchedule: () => void;
  onOpenAttendanceWhatsApp: () => void;
  onAttendanceChange: (status: AttendanceConfirmationStatus) => void;
  onRequestComplete: () => void;
  onRequestResolve: () => void;
}

const getBookingStartDate = (booking: BookingRecord) => {
  return new Date(`${booking.date}T${booking.time}:00`);
};

const getSimpleSituation = (booking: BookingRecord, attendanceLabel: string, paymentLabel: string) => {
  if (booking.status === 'completed') return 'Atendimento concluído.';
  if (booking.status === 'cancelled') return 'Agendamento cancelado.';
  if (booking.status === 'no_show') return 'Cliente não compareceu.';
  if (booking.attendanceConfirmationStatus === 'confirmed') {
    if (booking.paymentStatus === 'pending') {
      return 'Presença confirmada pelo cliente. Falta finalizar depois do atendimento.';
    }
    return `${attendanceLabel}. ${paymentLabel}.`;
  }

  return 'Aguardando o cliente confirmar pelo link.';
};

const getNextAction = (booking: BookingRecord) => {
  if (booking.status !== 'pending') {
    return 'Abra os detalhes se precisar conferir algo.';
  }

  if (getBookingStartDate(booking) <= new Date()) {
    return 'Finalizar atendimento ou resolver pendência.';
  }

  if (booking.attendanceConfirmationStatus === 'confirmed') {
    return 'Tudo certo — aguardar o horário do atendimento.';
  }

  return 'O cliente confirma pelo link. Se quiser, reenvie o lembrete no WhatsApp.';
};

export function BookingCard({
  booking,
  statusBadge,
  attendanceBadgeClassName,
  attendanceLabel,
  paymentLabel,
  bookingDuration,
  reminderSent,
  formatBookingDate,
  getBookingTimeRange,
  formatCurrency,
  onViewDetails,
  onAdjustSchedule,
  onOpenAttendanceWhatsApp,
  onAttendanceChange,
  onRequestComplete,
  onRequestResolve,
}: BookingCardProps) {
  const isPending = booking.status === 'pending';
  const isPastOrNow = getBookingStartDate(booking) <= new Date();
  const shouldConfirmAttendance = isPending && booking.attendanceConfirmationStatus !== 'confirmed' && !isPastOrNow;
  const mainSituation = getSimpleSituation(booking, attendanceLabel, paymentLabel);
  const nextAction = getNextAction(booking);

  const cardAccent = booking.needsAction
    ? 'border-l-[#BE123C]'
    : booking.attendanceConfirmationDue
      ? 'border-l-[#A0761B]'
      : booking.status === 'completed'
        ? 'border-l-[#15803D]'
        : 'border-l-[#9B4D6B]';

  const primaryAction = (() => {
    if (!isPending) {
      return {
        label: 'Detalhes',
        icon: <Eye className="w-4 h-4" />,
        className: 'bg-[#2D1A1A] hover:bg-[#1A0D12] text-white',
        onClick: onViewDetails,
      };
    }

    if (isPastOrNow) {
      return {
        label: 'Finalizar',
        icon: <CheckCircle className="w-4 h-4" />,
        className: 'bg-[#15803D] hover:bg-[#166534] text-white',
        onClick: onRequestComplete,
      };
    }

    if (shouldConfirmAttendance) {
      return {
        label: 'WhatsApp',
        icon: <MessageCircle className="w-4 h-4" />,
        className: 'bg-[#9B4D6B] hover:bg-[#7C3254] text-white',
        onClick: onOpenAttendanceWhatsApp,
      };
    }

    return {
      label: 'Detalhes',
      icon: <Eye className="w-4 h-4" />,
      className: 'bg-[#9B4D6B] hover:bg-[#7C3254] text-white',
      onClick: onViewDetails,
    };
  })();

  return (
    <div className={`bg-white rounded-[1.35rem] shadow-sm hover:shadow-md transition-all p-4 border border-[#E8D5C4] border-l-4 ${cardAccent}`}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${statusBadge.className}`}>
              {statusBadge.label}
            </span>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${attendanceBadgeClassName}`}>
              {attendanceLabel}
            </span>
          </div>

          <h3 className="truncate text-lg font-extrabold text-[#2D1A1A]">
            {booking.clientName}
          </h3>

          <p className="mt-0.5 truncate text-sm font-bold text-[#2D1A1A]/85">
            {booking.serviceName}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C3A3A]/62">
            {booking.employeeName && (
              <span className="font-bold text-[#9B4D6B]">
                {booking.employeeName}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-[#9B4D6B]" />
              {booking.clientPhone}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFF8F4] px-3 py-2.5 sm:min-w-[150px]">
          <div className="flex items-center gap-2 text-[#9B4D6B]">
            <CalendarDays className="w-4 h-4" />
            <p className="text-sm font-extrabold">{formatBookingDate(booking.date)}</p>
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[#2D1A1A]">
            <Clock className="w-4 h-4 text-[#9B4D6B]" />
            <p className="text-sm font-bold">{getBookingTimeRange(booking)}</p>
          </div>
          <p className="mt-0.5 pl-6 text-[11px] text-[#5C3A3A]/55">{bookingDuration} min</p>
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-3">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9B4D6B]">Situação</p>
            <p className="mt-1 text-sm font-extrabold text-[#2D1A1A]">{mainSituation}</p>
            <p className="mt-0.5 text-xs text-[#5C3A3A]/65">{nextAction}</p>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 md:block md:text-right">
            <div>
              <p className="text-[11px] text-[#5C3A3A]/55">Total</p>
              <p className="text-lg font-extrabold text-[#15803D]">{formatCurrency(booking.finalAmount)}</p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F9F1F5] px-2.5 py-1 text-[11px] font-bold text-[#5C3A3A] md:mt-1.5">
              <CreditCard className="w-3.5 h-3.5" />
              {paymentLabel}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${reminderSent ? 'bg-[#F0FDF4] text-[#15803D]' : 'bg-[#FFF8E6] text-[#8A6517]'}`}>
            <AlertCircle className="w-3.5 h-3.5" />
            {reminderSent ? 'Lembrete enviado' : 'Lembrete pendente'}
          </span>

          {booking.discountAmount > 0 && (
            <span className="inline-flex items-center rounded-full bg-[#FFF7ED] px-2.5 py-1 font-bold text-[#C2410C]">
              Desconto: {formatCurrency(booking.discountAmount)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
          <button
            type="button"
            onClick={primaryAction.onClick}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold flex items-center justify-center gap-2 transition ${primaryAction.className}`}
          >
            {primaryAction.icon}
            {primaryAction.label}
          </button>

          <button
            type="button"
            onClick={onViewDetails}
            className="rounded-xl border border-[#E8D5C4] bg-white px-3.5 py-2 text-xs font-bold text-[#5C3A3A] hover:bg-[#F9F1F5] flex items-center justify-center gap-2 transition"
          >
            <Eye className="w-4 h-4" />
            Detalhes
          </button>

          {isPending && (
            <button
              type="button"
              onClick={isPastOrNow ? onRequestResolve : onAdjustSchedule}
              className="rounded-xl bg-[#FFF8E6] px-3.5 py-2 text-xs font-bold text-[#8A6517] hover:bg-[#FFEFBD] flex items-center justify-center gap-2 transition"
            >
              <Edit className="w-4 h-4" />
              {isPastOrNow ? 'Resolver' : 'Reagendar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
