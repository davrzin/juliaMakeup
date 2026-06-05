import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  CheckCircle,
  Clock,
  MessageCircle,
  RefreshCw,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  adminNotifications,
  bookings,
  dashboard,
  type AdminNotificationRecord,
  type AttendanceConfirmationStatus,
  type DashboardBookingItem,
} from '../../../utils/api';
import { format } from 'date-fns';
import { adminRealtime } from '../../../utils/realtime';
import { ptBR } from 'date-fns/locale';
import { ConfirmActionDialog } from '../ui/ConfirmActionDialog';
import { CompactEmptyState } from './EmptyState';

interface AdminNotificationsProps {
  onNavigateToBookings: () => void;
  onNavigateToClients: () => void;
  onNavigateToTestimonials: () => void;
}

type NotificationSource = 'database' | 'dashboard';
type NotificationType = 'new_booking' | 'attendance_due' | 'needs_action' | 'phone_change' | 'testimonial' | 'system';

interface PanelNotification {
  id: string;
  source: NotificationSource;
  sourceId: string;
  type: NotificationType;
  title: string;
  description: string;
  booking?: DashboardBookingItem;
  bookingId?: string;
  createdAt?: string;
}

type ResolveStatus = 'cancelled' | 'no_show';

const DISMISSED_STORAGE_KEY = 'jumakeupDismissedAdminNotifications';
const TOAST_VISIBLE_MS = 10_000;

const formatBookingDate = (date: string) => {
  return format(new Date(`${date}T00:00:00`), 'dd/MM/yyyy', { locale: ptBR });
};

const formatNotificationDate = (value?: string) => {
  if (!value) return '';

  try {
    return format(new Date(value), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  } catch {
    return value;
  }
};

const formatTimeRange = (booking: DashboardBookingItem) => {
  return `${booking.time} às ${booking.endTime || booking.time}`;
};

const getWhatsAppNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '');

  if (digits.startsWith('55')) {
    return digits;
  }

  return `55${digits}`;
};

const loadDismissedIds = (): string[] => {
  try {
    const stored = localStorage.getItem(DISMISSED_STORAGE_KEY);

    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored);

    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
};

const saveDismissedIds = (ids: string[]) => {
  localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(ids));
};

const getDatabaseNotificationType = (type: string): NotificationType => {
  if (type === 'new_booking') return 'new_booking';
  if (type === 'attendance_due') return 'attendance_due';
  if (type === 'needs_action') return 'needs_action';
  if (type === 'client_phone_change_requested') return 'phone_change';
  if (type === 'testimonial_submitted') return 'testimonial';

  return 'system';
};

const getNotificationStyle = (type: NotificationType) => {
  if (type === 'new_booking') {
    return 'bg-[#F0FDF4] border-[#BBF7D0]';
  }

  if (type === 'attendance_due') {
    return 'bg-[#FFF8E6] border-[#EFD991]';
  }

  if (type === 'needs_action') {
    return 'bg-[#FFF1F2] border-[#FECACA]';
  }

  if (type === 'phone_change') {
    return 'bg-[#F9F1F5] border-[#E8D5C4]';
  }

  return 'bg-[#FFFDFB] border-[#E8D5C4]';
};

const getNotificationTimestamp = (notification: PanelNotification) => {
  if (notification.createdAt) {
    const createdAt = new Date(notification.createdAt).getTime();

    if (!Number.isNaN(createdAt)) {
      return createdAt;
    }
  }

  if (notification.booking) {
    const bookingDate = new Date(`${notification.booking.date}T${notification.booking.time}:00`).getTime();

    if (!Number.isNaN(bookingDate)) {
      return bookingDate;
    }
  }

  return 0;
};

const shouldShowToastForNotification = (
  notification: PanelNotification,
  dismissedIds: string[],
  hiddenToastIds: string[],
) => {
  if (hiddenToastIds.includes(notification.id)) {
    return false;
  }

  if (notification.source === 'database') {
    return true;
  }

  return !dismissedIds.includes(notification.id);
};

export function AdminNotifications({ onNavigateToBookings, onNavigateToClients, onNavigateToTestimonials }: AdminNotificationsProps) {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const notificationIdsRef = useRef<string[]>([]);

  const [notifications, setNotifications] = useState<PanelNotification[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>(loadDismissedIds);
  const [hiddenToastIds, setHiddenToastIds] = useState<string[]>([]);
  const [activeToastId, setActiveToastId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [resolveTarget, setResolveTarget] = useState<{ notification: PanelNotification; status: ResolveStatus } | null>(null);

  useEffect(() => {
    notificationIdsRef.current = notifications.map((notification) => notification.id);
  }, [notifications]);

  useEffect(() => {
    loadNotifications({ showLoading: true, forceRefresh: true });

    const intervalId = window.setInterval(() => {
      loadNotifications({ showLoading: false, forceRefresh: true });
    }, 30_000);

    return () => window.clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const unsubscribe = adminRealtime.subscribe((event) => {
      if (
        event.type === 'new_booking' ||
        event.type === 'booking_updated' ||
        event.type === 'booking_cancelled' ||
        event.type === 'admin_notification_created' ||
        event.type === 'admin_notification_read' ||
        event.type === 'schedule_updated'
      ) {
        void loadNotifications({ showLoading: false, forceRefresh: true });
      }
    });

    adminRealtime.connect();

    return () => {
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!panelOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (!rootRef.current) return;

      if (!rootRef.current.contains(event.target as Node)) {
        setPanelOpen(false);
      }
    };

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPanelOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [panelOpen]);

  const buildDatabaseNotifications = (items: AdminNotificationRecord[]): PanelNotification[] => {
    return items.map((item) => ({
      id: `database-${item.id}`,
      source: 'database',
      sourceId: item.id,
      type: getDatabaseNotificationType(item.type),
      title: item.title,
      description: item.message,
      bookingId: item.bookingId,
      createdAt: item.createdAt,
    }));
  };

  const buildDashboardNotifications = (items: {
    attendanceConfirmationSchedule: DashboardBookingItem[];
    pendingActionSchedule: DashboardBookingItem[];
  }) => {
    const attendanceNotifications: PanelNotification[] = items.attendanceConfirmationSchedule
      .filter((booking) => booking.attendanceConfirmationStatus === 'pending')
      .map((booking) => ({
        id: `attendance_due-${booking.id}`,
        source: 'dashboard',
        sourceId: `attendance_due-${booking.id}`,
        type: 'attendance_due',
        title: 'Confirmar presença',
        description: `${booking.clientName} • ${booking.serviceName} das ${formatTimeRange(booking)}`,
        booking,
        bookingId: booking.id,
      }));

    const pendingActionNotifications: PanelNotification[] = items.pendingActionSchedule.map((booking) => ({
      id: `needs_action-${booking.id}`,
      source: 'dashboard',
      sourceId: `needs_action-${booking.id}`,
      type: 'needs_action',
      title: 'Pendente de ação',
      description: `${booking.clientName} • ${booking.serviceName} já passou do horário`,
      booking,
      bookingId: booking.id,
    }));

    return [...attendanceNotifications, ...pendingActionNotifications].sort((a, b) => {
      const first = a.booking ? `${a.booking.date} ${a.booking.time}` : '';
      const second = b.booking ? `${b.booking.date} ${b.booking.time}` : '';
      return first.localeCompare(second);
    });
  };

  const syncDismissedIds = (currentNotifications: PanelNotification[]) => {
    const dashboardNotifications = currentNotifications.filter((item) => item.source === 'dashboard');
    const currentIds = new Set(dashboardNotifications.map((item) => item.id));

    setDismissedIds((current) => {
      const filtered = current.filter((id) => currentIds.has(id));
      saveDismissedIds(filtered);
      return filtered;
    });
  };

  const loadNotifications = async (
    options: { showLoading?: boolean; forceRefresh?: boolean } = {},
  ) => {
    const showLoading = options.showLoading ?? true;
    const forceRefresh = options.forceRefresh ?? false;

    if (showLoading && notifications.length === 0) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    try {
      const [databaseItems, stats] = await Promise.all([
        adminNotifications.list({ includeRead: false, limit: 30, forceRefresh }),
        dashboard.getStats(undefined, undefined, { forceRefresh }),
      ]);

      const databaseNotifications = buildDatabaseNotifications(databaseItems);
      const dashboardNotifications = buildDashboardNotifications(stats);
      const nextNotifications = [...databaseNotifications, ...dashboardNotifications];

      setNotifications(nextNotifications);
      syncDismissedIds(nextNotifications);
      setHiddenToastIds((current) => {
        const currentIds = new Set(nextNotifications.map((item) => item.id));
        return current.filter((id) => currentIds.has(id));
      });
      setLastUpdatedAt(new Date());
    } catch (error) {
      console.error('Erro ao carregar notificações:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const dismissToast = async (notification: PanelNotification) => {
    if (notification.source === 'database') {
      setActionLoadingId(notification.id);

      try {
        await adminNotifications.markRead(notification.sourceId, true);
        await loadNotifications({ showLoading: false, forceRefresh: true });
      } catch (error) {
        console.error('Erro ao marcar notificação como lida:', error);
      } finally {
        setActionLoadingId(null);
      }

      return;
    }

    setDismissedIds((current) => {
      const next = current.includes(notification.id) ? current : [...current, notification.id];
      saveDismissedIds(next);
      return next;
    });
  };

  const latestToastCandidate = useMemo(() => {
    if (panelOpen) return null;

    return [...notifications]
      .filter((notification) =>
        shouldShowToastForNotification(notification, dismissedIds, hiddenToastIds),
      )
      .sort((a, b) => getNotificationTimestamp(b) - getNotificationTimestamp(a))[0] ?? null;
  }, [notifications, dismissedIds, hiddenToastIds, panelOpen]);

  useEffect(() => {
    if (!latestToastCandidate) {
      setActiveToastId(null);
      return;
    }

    setActiveToastId((current) => {
      if (current === latestToastCandidate.id) {
        return current;
      }

      return latestToastCandidate.id;
    });
  }, [latestToastCandidate?.id]);

  useEffect(() => {
    if (!activeToastId) return;

    const timeoutId = window.setTimeout(() => {
      setHiddenToastIds((current) =>
        Array.from(new Set([...current, ...notificationIdsRef.current])),
      );
      setActiveToastId(null);
    }, TOAST_VISIBLE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [activeToastId]);

  const toastNotification = useMemo(() => {
    if (!activeToastId) return null;

    return notifications.find((notification) => notification.id === activeToastId) ?? null;
  }, [notifications, activeToastId]);

  const hideToast = () => {
    setHiddenToastIds((current) =>
      Array.from(new Set([...current, ...notificationIdsRef.current])),
    );
    setActiveToastId(null);
  };

  const handleMarkRead = async (notification: PanelNotification) => {
    if (notification.source !== 'database') {
      dismissToast(notification);
      return;
    }

    setActionLoadingId(notification.id);

    try {
      await adminNotifications.markRead(notification.sourceId, true);
      await loadNotifications({ showLoading: false, forceRefresh: true });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Erro ao marcar notificação como lida');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setRefreshing(true);

    try {
      await adminNotifications.markAllRead();

      const dashboardIds = notifications
        .filter((notification) => notification.source === 'dashboard')
        .map((notification) => notification.id);

      setDismissedIds(dashboardIds);
      saveDismissedIds(dashboardIds);

      await loadNotifications({ showLoading: false, forceRefresh: true });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Erro ao marcar notificações como lidas');
    } finally {
      setRefreshing(false);
    }
  };

  const handleAttendanceChange = async (
    notification: PanelNotification,
    status: AttendanceConfirmationStatus,
  ) => {
    if (!notification.booking) return;

    setActionLoadingId(notification.id);

    try {
      await bookings.admin.updateAttendance(notification.booking.id, status);
      await loadNotifications({ showLoading: false, forceRefresh: true });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Erro ao atualizar confirmação');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleResolveBooking = (
    notification: PanelNotification,
    status: ResolveStatus,
  ) => {
    if (!notification.booking) return;

    setResolveTarget({ notification, status });
  };

  const confirmResolveBooking = async () => {
    const booking = resolveTarget?.notification.booking;

    if (!resolveTarget || !booking) return;

    const { notification, status } = resolveTarget;

    setActionLoadingId(notification.id);

    try {
      await bookings.admin.resolve(booking.id, status);
      setResolveTarget(null);
      await loadNotifications({ showLoading: false, forceRefresh: true });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Erro ao resolver agendamento');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleWhatsApp = async (notification: PanelNotification) => {
    if (!notification.booking) return;

    const booking = notification.booking;
    const whatsappNumber = getWhatsAppNumber(booking.clientPhone);

    const message = `Olá, ${booking.clientName}! Tudo certo para seu atendimento na JuMakeup?

Serviço: ${booking.serviceName}
Data: ${formatBookingDate(booking.date)}
Horário: ${formatTimeRange(booking)}

Pode confirmar sua presença, por favor? ✨`;

    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, '_blank');

    setActionLoadingId(notification.id);

    try {
      await bookings.admin.markAttendanceMessageSent(booking.id);
      await loadNotifications({ showLoading: false, forceRefresh: true });
    } catch (error) {
      console.error('Erro ao marcar mensagem enviada:', error);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenBookings = () => {
    setPanelOpen(false);
    onNavigateToBookings();
  };

  const handleOpenClients = () => {
    setPanelOpen(false);
    onNavigateToClients();
  };

  const handleOpenTestimonials = () => {
    setPanelOpen(false);
    onNavigateToTestimonials();
  };

  const renderNotificationActions = (notification: PanelNotification, compact = false) => {
    const isLoading = actionLoadingId === notification.id;

    if (notification.type === 'phone_change') {
      return (
        <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-2`}>
          <button
            type="button"
            onClick={handleOpenClients}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <UserCheck className="w-4 h-4" />
            Ver clientes
          </button>

          <button
            type="button"
            onClick={() => handleMarkRead(notification)}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <CheckCircle className="w-4 h-4" />
            Marcar lida
          </button>
        </div>
      );
    }


    if (notification.type === 'testimonial') {
      return (
        <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-2`}>
          <button
            type="button"
            onClick={handleOpenTestimonials}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <MessageCircle className="w-4 h-4" />
            Ver depoimentos
          </button>

          <button
            type="button"
            onClick={() => handleMarkRead(notification)}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <CheckCircle className="w-4 h-4" />
            Marcar lida
          </button>
        </div>
      );
    }

    if (notification.type === 'new_booking' || notification.source === 'database') {
      return (
        <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-2`}>
          <button
            type="button"
            onClick={handleOpenBookings}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <Clock className="w-4 h-4" />
            Ver agendamentos
          </button>

          <button
            type="button"
            onClick={() => handleMarkRead(notification)}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <CheckCircle className="w-4 h-4" />
            Marcar lida
          </button>
        </div>
      );
    }

    if (notification.type === 'attendance_due') {
      return (
        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => handleWhatsApp(notification)}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <MessageCircle className="w-4 h-4" />
            Enviar lembrete (WhatsApp)
          </button>
        </div>
      );
    }

    return (
      <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'} gap-2`}>
        <button
          type="button"
          onClick={handleOpenBookings}
          disabled={isLoading}
          className="px-3 py-2 rounded-lg bg-[#F9F1F5] text-[#9B4D6B] hover:bg-[#F0DEE7] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
        >
          <Clock className="w-4 h-4" />
          Ver
        </button>

        <button
          type="button"
          onClick={() => handleResolveBooking(notification, 'cancelled')}
          disabled={isLoading}
          className="px-3 py-2 rounded-lg bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
        >
          <XCircle className="w-4 h-4" />
          Cancelou
        </button>

        <button
          type="button"
          onClick={() => handleResolveBooking(notification, 'no_show')}
          disabled={isLoading}
          className="px-3 py-2 rounded-lg bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-1"
        >
          <AlertTriangle className="w-4 h-4" />
          Não compareceu
        </button>
      </div>
    );
  };

  const lastUpdatedLabel = lastUpdatedAt
    ? format(lastUpdatedAt, 'HH:mm', { locale: ptBR })
    : null;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setPanelOpen((current) => !current)}
        className="relative w-10 h-10 rounded-full bg-[#F9F1F5] border border-[#E8D5C4] flex items-center justify-center text-[#9B4D6B] hover:bg-[#F0DEE7] transition-colors"
        aria-label="Abrir notificações"
        aria-expanded={panelOpen}
      >
        {refreshing ? (
          <RefreshCw className="w-5 h-5 animate-spin" />
        ) : (
          <Bell className="w-5 h-5" />
        )}

        <AnimatePresence>
          {notifications.length > 0 ? (
            <motion.span
              key="notifications-count"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.65 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.65 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#BE123C] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white"
            >
              {notifications.length > 99 ? '99+' : notifications.length}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {panelOpen ? (
          <motion.div
            key="notifications-panel"
            initial={reduceMotion ? false : { opacity: 0, y: -10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed left-3 right-3 top-[calc(env(safe-area-inset-top)+4.75rem)] max-h-[calc(100dvh-6rem)] overflow-hidden rounded-2xl bg-white border border-[#E8D5C4] shadow-2xl z-[90] sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[440px] sm:max-h-[75vh] origin-top-right"
          >
          <div className="p-4 border-b border-[#E8D5C4] flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-[#2D1A1A]">
                Notificações
              </h3>

              <p className="text-xs text-[#5C3A3A]/60">
                {notifications.length > 0
                  ? `${notifications.length} alerta(s) pendente(s)`
                  : 'Nenhum alerta pendente'}
                {lastUpdatedLabel ? ` • Atualizado às ${lastUpdatedLabel}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-1">
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={refreshing || loading}
                  className="px-2 py-1.5 rounded-lg hover:bg-[#F9F1F5] text-[#5C3A3A] disabled:opacity-60 text-xs font-semibold"
                  title="Marcar todas como lidas"
                >
                  Limpar
                </button>
              )}

              <button
                type="button"
                onClick={() => loadNotifications({ showLoading: false, forceRefresh: true })}
                disabled={refreshing || loading}
                className="p-1.5 rounded-lg hover:bg-[#F9F1F5] text-[#5C3A3A] disabled:opacity-60"
                aria-label="Atualizar notificações"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F9F1F5] text-[#5C3A3A]"
                aria-label="Fechar notificações"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[calc(100dvh-12rem)] sm:max-h-[60vh] overflow-y-auto overscroll-contain p-3">
            {loading && notifications.length === 0 ? (
              <NotificationsSkeleton />
            ) : notifications.length === 0 ? (
              <CompactEmptyState
                icon={<CheckCircle className="h-5 w-5" />}
                title="Nenhuma notificação pendente"
                description="Quando surgir um novo alerta do painel, ele aparecerá aqui."
                className="py-8"
              />
            ) : (
              <motion.div layout className="flex flex-col gap-3">
                <AnimatePresence initial={false} mode="popLayout">
                  {notifications.map((notification) => (
                    <motion.div
                      layout
                      key={notification.id}
                      initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985, height: 0, marginTop: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
                      transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className={`overflow-hidden rounded-2xl border p-4 ${getNotificationStyle(notification.type)}`}
                    >
                    <div className="mb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#2D1A1A]">
                            {notification.title}
                          </p>

                          <p className="text-sm text-[#5C3A3A]/75">
                            {notification.description}
                          </p>
                        </div>

                        {notification.booking && (
                          <span className="text-xs text-[#5C3A3A]/60 whitespace-nowrap">
                            {notification.booking.time}
                          </span>
                        )}
                      </div>

                      {notification.booking ? (
                        <p className="text-xs text-[#5C3A3A]/55 mt-1">
                          {formatBookingDate(notification.booking.date)} • {formatTimeRange(notification.booking)} • {notification.booking.serviceDuration} min
                        </p>
                      ) : notification.createdAt ? (
                        <p className="text-xs text-[#5C3A3A]/55 mt-1">
                          {formatNotificationDate(notification.createdAt)}
                        </p>
                      ) : null}
                    </div>

                    {renderNotificationActions(notification)}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {toastNotification ? (
          <motion.div
            key={toastNotification.id}
            initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed left-3 right-3 bottom-[calc(env(safe-area-inset-bottom)+1rem)] sm:left-auto sm:right-4 sm:top-20 sm:bottom-auto sm:w-[380px] z-[80]"
          >
          <div
            className={`relative rounded-2xl shadow-2xl border p-4 pr-10 ${getNotificationStyle(toastNotification.type)}`}
          >
            <button
              type="button"
              onClick={hideToast}
              className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-white/60 text-[#5C3A3A]"
              aria-label="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>

            <p className="font-bold text-[#2D1A1A] mb-1">
              {toastNotification.title}
            </p>

            <p className="text-sm text-[#5C3A3A]/75 mb-1">
              {toastNotification.description}
            </p>

            {toastNotification.booking ? (
              <p className="text-xs text-[#5C3A3A]/55 mb-3">
                {formatBookingDate(toastNotification.booking.date)} • {formatTimeRange(toastNotification.booking)} • {toastNotification.booking.serviceDuration} min
              </p>
            ) : toastNotification.createdAt ? (
              <p className="text-xs text-[#5C3A3A]/55 mb-3">
                {formatNotificationDate(toastNotification.createdAt)}
              </p>
            ) : null}

            {renderNotificationActions(toastNotification, true)}
          </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ConfirmActionDialog
        open={Boolean(resolveTarget)}
        title={resolveTarget?.status === 'cancelled' ? 'Marcar como cancelado?' : 'Marcar como não compareceu?'}
        description={
          resolveTarget?.notification.booking ? (
            <span>
              Você vai atualizar o agendamento de <strong>{resolveTarget.notification.booking.clientName}</strong>. Essa ação muda o status do atendimento no painel.
            </span>
          ) : (
            'Confirme a ação para continuar.'
          )
        }
        confirmLabel={resolveTarget?.status === 'cancelled' ? 'Marcar como cancelado' : 'Marcar não compareceu'}
        tone={resolveTarget?.status === 'cancelled' ? 'warning' : 'danger'}
        loading={Boolean(resolveTarget && actionLoadingId === resolveTarget.notification.id)}
        onClose={() => setResolveTarget(null)}
        onConfirm={confirmResolveBooking}
      />
    </div>
  );
}

function NotificationsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4"
        >
          <div className="h-4 w-36 bg-[#F9F1F5] rounded animate-pulse mb-3" />
          <div className="h-3 w-full bg-[#F9F1F5] rounded animate-pulse mb-2" />
          <div className="h-3 w-3/4 bg-[#F9F1F5] rounded animate-pulse mb-4" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-8 rounded-lg bg-[#F9F1F5] animate-pulse" />
            <div className="h-8 rounded-lg bg-[#F9F1F5] animate-pulse" />
            <div className="h-8 rounded-lg bg-[#F9F1F5] animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
