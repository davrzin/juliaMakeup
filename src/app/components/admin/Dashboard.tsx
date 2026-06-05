import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  CalendarX,
  CheckCircle,
  Clock,
  DollarSign,
  ListChecks,
  MessageCircleWarning,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Wallet,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import {
  dashboard,
  type BookingStatus,
  type DashboardBookingItem,
  type DashboardStats,
  type PaymentStatus,
} from '../../../utils/api';
import { adminRealtime, type RealtimeEvent } from '../../../utils/realtime';
import { CompactEmptyState } from './EmptyState';

interface BookingDashboardFilter {
  kind:
    | 'all'
    | 'today'
    | 'upcoming'
    | 'receivable'
    | 'total_paid'
    | 'month'
    | 'month_paid'
    | 'month_receivable'
    | 'month_status'
    | 'needs_action'
    | 'attendance_due';
  label: string;
  month?: number;
  year?: number;
  status?: BookingStatus;
  paymentStatus?: PaymentStatus;
}

interface DashboardProps {
  onNavigate?: (page: string) => void;
  onOpenBookingFilter?: (filter: BookingDashboardFilter) => void;
}

interface DashboardCard {
  title: string;
  value: string | number;
  subtitle: string;
  icon: LucideIcon;
  bg: string;
  text: string;
  border: string;
  onDetails: () => void;
}

const monthOptions = [
  { value: 1, label: 'Janeiro' },
  { value: 2, label: 'Fevereiro' },
  { value: 3, label: 'Março' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Maio' },
  { value: 6, label: 'Junho' },
  { value: 7, label: 'Julho' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Setembro' },
  { value: 10, label: 'Outubro' },
  { value: 11, label: 'Novembro' },
  { value: 12, label: 'Dezembro' },
];

const attendanceLabels: Record<string, string> = {
  pending: 'Aguardando confirmação',
  confirmed: 'Confirmou presença',
  no_response: 'Não respondeu',
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

const getMonthLabel = (month: number) => {
  return monthOptions.find((item) => item.value === month)?.label ?? String(month);
};

const formatLastUpdated = (date: Date | null) => {
  if (!date) return '';

  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const REALTIME_DASHBOARD_EVENTS = new Set([
  'new_booking',
  'booking_updated',
  'booking_cancelled',
  'admin_notification_created',
  'admin_notification_read',
  'admin_notification_read_all',
  'schedule_updated',
  'service_updated',
]);

const shouldRefreshDashboard = (event: RealtimeEvent) => {
  return REALTIME_DASHBOARD_EVENTS.has(event.type);
};

const getBookingEndTime = (booking: DashboardBookingItem) => {
  return (booking as DashboardBookingItem & { endTime?: string }).endTime;
};

const formatBookingTimeRange = (booking: DashboardBookingItem) => {
  const endTime = getBookingEndTime(booking);

  if (!endTime || endTime === booking.time) {
    return booking.time;
  }

  return `${booking.time} às ${endTime}`;
};

export function Dashboard({ onNavigate, onOpenBookingFilter }: DashboardProps) {
  const today = useMemo(() => new Date(), []);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const realtimeRefreshTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    loadStats({
      showMainLoading: !stats,
      forceRefresh: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      loadStats({
        showMainLoading: false,
        forceRefresh: true,
      });
    }, 60_000);

    return () => window.clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, selectedYear]);

  const loadStats = async (
    options: {
      showMainLoading?: boolean;
      forceRefresh?: boolean;
    } = {},
  ) => {
    const showMainLoading = options.showMainLoading ?? true;
    const forceRefresh = options.forceRefresh ?? false;

    if (showMainLoading && !stats) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setLoadError('');

    try {
      const data = await dashboard.getStats(selectedMonth, selectedYear, {
        forceRefresh,
      });

      setStats(data);
      setLastUpdatedAt(new Date());
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error);
      setLoadError('Erro ao carregar dados do dashboard.');

      if (showMainLoading && !stats) {
        setStats(null);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const scheduleRealtimeRefresh = () => {
    if (realtimeRefreshTimeoutRef.current) {
      window.clearTimeout(realtimeRefreshTimeoutRef.current);
    }

    realtimeRefreshTimeoutRef.current = window.setTimeout(() => {
      realtimeRefreshTimeoutRef.current = null;

      void loadStats({
        showMainLoading: false,
        forceRefresh: true,
      });
    }, 300);
  };

  useEffect(() => {
    adminRealtime.connect();

    const unsubscribe = adminRealtime.subscribe((event) => {
      if (!shouldRefreshDashboard(event)) {
        return;
      }

      scheduleRealtimeRefresh();
    });

    return () => {
      unsubscribe();

      if (realtimeRefreshTimeoutRef.current) {
        window.clearTimeout(realtimeRefreshTimeoutRef.current);
        realtimeRefreshTimeoutRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, selectedYear]);

  const openFilter = (filter: BookingDashboardFilter) => {
    onOpenBookingFilter?.(filter);
  };

  const selectedMonthLabel = `${getMonthLabel(selectedMonth)}/${selectedYear}`;

  const getTodayPreview = (items: DashboardBookingItem[]) => {
    return [...items]
      .sort((a, b) => a.time.localeCompare(b.time))
      .slice(0, 3);
  };

  const cards: DashboardCard[] = stats
    ? [
        {
          title: 'Agendamentos Hoje',
          value: stats.todayBookings,
          subtitle: 'Atendimentos marcados para hoje',
          icon: Calendar,
          bg: 'bg-[#F9F1F5]',
          text: 'text-[#9B4D6B]',
          border: 'border-[#E8D5C4]',
          onDetails: () =>
            openFilter({
              kind: 'today',
              label: 'Agendamentos de hoje',
            }),
        },
        {
          title: 'Confirmar Presença',
          value: stats.attendanceConfirmationDue,
          subtitle: 'Faltando até 1 hora',
          icon: MessageCircleWarning,
          bg: 'bg-[#FFF8E6]',
          text: 'text-[#A0761B]',
          border: 'border-[#EFD991]',
          onDetails: () =>
            openFilter({
              kind: 'attendance_due',
              label: 'Confirmações de presença pendentes',
            }),
        },
        {
          title: 'Pendentes de Ação',
          value: stats.pendingActionBookings,
          subtitle: 'Passaram do horário',
          icon: AlertTriangle,
          bg: 'bg-[#FFF1F2]',
          text: 'text-[#BE123C]',
          border: 'border-[#FECACA]',
          onDetails: () =>
            openFilter({
              kind: 'needs_action',
              label: 'Agendamentos pendentes de ação',
            }),
        },
        {
          title: 'Faturamento Recebido',
          value: formatCurrency(stats.totalRevenue),
          subtitle: 'Somente concluídos',
          icon: DollarSign,
          bg: 'bg-[#F0FDF4]',
          text: 'text-[#15803D]',
          border: 'border-[#BBF7D0]',
          onDetails: () =>
            openFilter({
              kind: 'total_paid',
              label: 'Faturamento recebido',
              status: 'completed',
              paymentStatus: 'paid',
            }),
        },
        {
          title: 'Próximos Agendamentos',
          value: stats.upcomingBookings,
          subtitle: 'Agendamentos futuros',
          icon: Clock,
          bg: 'bg-[#F6F1FF]',
          text: 'text-[#7C3AED]',
          border: 'border-[#DDD6FE]',
          onDetails: () =>
            openFilter({
              kind: 'upcoming',
              label: 'Próximos agendamentos',
            }),
        },
      ]
    : [];

  if (loading && !stats) {
    return <DashboardSkeleton />;
  }

  if (!stats) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center px-4 text-center">
        <div className="bg-white rounded-2xl border border-[#E8D5C4] shadow-sm p-8">
          <AlertTriangle className="w-8 h-8 text-[#9B4D6B] mx-auto mb-3" />

          <p className="text-sm sm:text-base text-[#5C3A3A]/70">
            {loadError || 'Erro ao carregar dados do dashboard.'}
          </p>

          <button
            type="button"
            onClick={() =>
              loadStats({
                showMainLoading: true,
                forceRefresh: true,
              })
            }
            className="mt-4 px-5 py-2.5 rounded-xl bg-[#9B4D6B] text-white text-sm font-semibold hover:bg-[#7C3254]"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  const todayPreview = getTodayPreview(stats.todaySchedule);

  return (
    <div className="admin-dashboard-page w-full max-w-full overflow-hidden">
      <section className="admin-hero-panel mb-5 sm:mb-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E8D5C4] bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9B4D6B]">
              Central do dia
            </div>

            <h2 className="max-w-3xl text-2xl font-bold leading-tight text-[#2D1A1A] sm:text-3xl">
              Priorize o que precisa de atenção agora.
            </h2>

            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#5C3A3A]/70 sm:text-base">
              Acompanhe agendamentos, confirmações e valores sem sair da tela principal do painel.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {refreshing && (
                <span className="admin-status-pill admin-status-pill--accent">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Atualizando dados
                </span>
              )}

              {!refreshing && lastUpdatedAt && (
                <span className="admin-status-pill">
                  Atualizado às {formatLastUpdated(lastUpdatedAt)}
                </span>
              )}

              {loadError && (
                <span className="admin-status-pill admin-status-pill--danger">
                  {loadError}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:min-w-[520px]">
            <button
              type="button"
              onClick={() => onNavigate?.('bookings')}
              className="admin-quick-tile"
            >
              <CalendarPlus className="h-4 w-4 text-[#9B4D6B]" />
              <span>Novo agendamento</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.('clients')}
              className="admin-quick-tile"
            >
              <UserPlus className="h-4 w-4 text-[#9B4D6B]" />
              <span>Novo cliente</span>
            </button>

            <button
              type="button"
              onClick={() =>
                loadStats({
                  showMainLoading: false,
                  forceRefresh: true,
                })
              }
              disabled={refreshing}
              className="admin-quick-tile disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-[#9B4D6B] ${refreshing ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
        {cards.map((card) => (
          <DashboardMetricCard key={card.title} card={card} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6 sm:mb-8">
        <div className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#2D1A1A]">
                Resumo do Mês
              </h3>

              <p className="text-xs text-[#5C3A3A]/55 mt-1">
                Selecione um mês e veja os detalhes em agendamentos.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                  name="dashboardSelectedMonth"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-4 py-2.5 border border-[#E8D5C4] rounded-xl bg-white text-sm text-[#2D1A1A] focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
              >
                {monthOptions.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>

              <input
                  name="dashboardSelectedYear"
                type="number"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                min={2020}
                max={2100}
                className="px-4 py-2.5 border border-[#E8D5C4] rounded-xl bg-white text-sm text-[#2D1A1A] focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
              />
            </div>
          </div>

          <div className="space-y-3">
            <MonthSummaryRow
              label="Agendamentos no mês"
              value={stats.monthBookings}
              valueClassName="text-[#9B4D6B]"
              containerClassName="bg-[#F9F1F5] border-[#E8D5C4]/70"
              onClick={() =>
                openFilter({
                  kind: 'month',
                  label: `Agendamentos em ${selectedMonthLabel}`,
                  month: selectedMonth,
                  year: selectedYear,
                })
              }
            />

            <MonthSummaryRow
              label="Faturamento recebido no mês"
              value={formatCurrency(stats.monthRevenue)}
              valueClassName="text-[#15803D]"
              containerClassName="bg-[#F0FDF4] border-[#BBF7D0]"
              onClick={() =>
                openFilter({
                  kind: 'month_paid',
                  label: `Faturamento recebido em ${selectedMonthLabel}`,
                  month: selectedMonth,
                  year: selectedYear,
                  status: 'completed',
                  paymentStatus: 'paid',
                })
              }
            />

            <MonthSummaryRow
              label="A receber no mês"
              value={formatCurrency(stats.monthReceivableAmount)}
              valueClassName="text-[#A0761B]"
              containerClassName="bg-[#FFF8E6] border-[#EFD991]"
              onClick={() =>
                openFilter({
                  kind: 'month_receivable',
                  label: `Valores a receber em ${selectedMonthLabel}`,
                  month: selectedMonth,
                  year: selectedYear,
                  status: 'completed',
                  paymentStatus: 'pending',
                })
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <MonthStatusCard
                icon={CheckCircle}
                title="Concluídos"
                value={stats.completedMonthBookings}
                color="text-[#15803D]"
                onClick={() =>
                  openFilter({
                    kind: 'month_status',
                    label: `Concluídos em ${selectedMonthLabel}`,
                    month: selectedMonth,
                    year: selectedYear,
                    status: 'completed',
                  })
                }
              />

              <MonthStatusCard
                icon={XCircle}
                title="Cancelados"
                value={stats.cancelledMonthBookings}
                color="text-[#BE123C]"
                onClick={() =>
                  openFilter({
                    kind: 'month_status',
                    label: `Cancelados em ${selectedMonthLabel}`,
                    month: selectedMonth,
                    year: selectedYear,
                    status: 'cancelled',
                  })
                }
              />

              <MonthStatusCard
                icon={AlertTriangle}
                title="Não compareceu"
                value={stats.noShowMonthBookings}
                color="text-[#7C3AED]"
                onClick={() =>
                  openFilter({
                    kind: 'month_status',
                    label: `Não compareceu em ${selectedMonthLabel}`,
                    month: selectedMonth,
                    year: selectedYear,
                    status: 'no_show',
                  })
                }
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5 sm:p-6">
          <h3 className="text-lg sm:text-xl font-bold text-[#2D1A1A] mb-4">
            Ações Rápidas
          </h3>

          <div className="space-y-3">
            <QuickActionButton
              icon={CalendarPlus}
              label="Criar Novo Agendamento"
              onClick={() => onNavigate?.('bookings')}
              className="bg-[#9B4D6B] hover:bg-[#7C3254]"
            />

            <QuickActionButton
              icon={UserPlus}
              label="Criar Novo Cliente"
              onClick={() => onNavigate?.('clients')}
              className="bg-[#C9A84C] hover:bg-[#B89436]"
            />

            <QuickActionButton
              icon={ListChecks}
              label="Ver Todos os Agendamentos"
              onClick={() => onNavigate?.('bookings')}
              className="bg-[#2D1A1A] hover:bg-[#1A0D12]"
            />
          </div>

          <div className="mt-5 rounded-2xl bg-[#FFFDFB] border border-[#E8D5C4] p-4">
            <div className="flex items-start gap-3">
              <Wallet className="w-5 h-5 text-[#C9A84C] shrink-0 mt-0.5" />

              <div>
                <p className="text-sm font-bold text-[#2D1A1A]">
                  Financeiro geral
                </p>

                <p className="text-xs text-[#5C3A3A]/60 mt-1">
                  Total a receber: {formatCurrency(stats.receivableAmount)} • Pagamentos pendentes: {stats.pendingPayments}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl bg-[#F9F1F5] border border-[#E8D5C4] p-4">
            <div className="flex items-start gap-3">
              <TrendingUp className="w-5 h-5 text-[#9B4D6B] shrink-0 mt-0.5" />

              <div>
                <p className="text-sm font-bold text-[#2D1A1A]">
                  Clientes cadastrados
                </p>

                <p className="text-xs text-[#5C3A3A]/60 mt-1">
                  Total de clientes no sistema: {stats.totalClients}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-[#2D1A1A]">
              Agenda de Hoje
            </h3>

            <p className="text-xs text-[#5C3A3A]/55 mt-1">
              Primeiros atendimentos do dia em ordem de horário.
            </p>
          </div>

          {stats.todaySchedule.length > 0 && (
            <button
              type="button"
              onClick={() =>
                openFilter({
                  kind: 'today',
                  label: 'Agendamentos de hoje',
                })
              }
              className="text-xs sm:text-sm font-semibold text-[#9B4D6B] hover:text-[#7C3254]"
            >
              Ver mais
            </button>
          )}
        </div>

        {todayPreview.length === 0 ? (
          <CompactEmptyState
            icon={<CalendarX className="h-5 w-5" />}
            title="Nenhum agendamento para hoje."
            description="Quando houver atendimento marcado para hoje, ele aparecerá aqui em ordem de horário."
            actionLabel="Novo agendamento"
            onAction={() => onNavigate?.('bookings')}
          />
        ) : (
          <div className="space-y-3">
            {todayPreview.map((booking) => (
              <div
                key={booking.id}
                className="p-4 border border-[#E8D5C4] rounded-2xl bg-[#FFFDFB]"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#2D1A1A]">
                      {booking.clientName}
                    </p>

                    <p className="text-sm text-[#5C3A3A]/70">
                      {booking.serviceName}
                    </p>

                    <p className="text-xs text-[#5C3A3A]/50 mt-1">
                      {booking.clientPhone}
                    </p>

                    <p className="text-xs text-[#5C3A3A]/50 mt-1">
                      Presença: {attendanceLabels[booking.attendanceConfirmationStatus]}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="font-bold text-[#9B4D6B]">
                      {formatBookingTimeRange(booking)}
                    </p>

                    <p className="text-xs text-[#5C3A3A]/50">
                      {booking.serviceDuration} min
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface DashboardMetricCardProps {
  card: DashboardCard;
}

function DashboardMetricCard({ card }: DashboardMetricCardProps) {
  return (
    <button
      type="button"
      onClick={card.onDetails}
      className={`admin-metric-card group text-left ${card.border}`}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className={`rounded-2xl p-3 ${card.bg}`}>
          <card.icon className={card.text} size={23} />
        </div>

        <ArrowRight className="h-4 w-4 text-[#9B4D6B]/45 transition-transform group-hover:translate-x-0.5 group-hover:text-[#9B4D6B]" />
      </div>

      <h3 className="mb-1 text-sm font-semibold text-[#5C3A3A]/70">
        {card.title}
      </h3>

      <p className={`mb-1 break-words text-2xl font-extrabold sm:text-3xl ${card.text}`}>
        {card.value}
      </p>

      <p className="text-xs leading-relaxed text-[#5C3A3A]/50">
        {card.subtitle}
      </p>
    </button>
  );
}

interface MonthSummaryRowProps {
  label: string;
  value: string | number;
  valueClassName: string;
  containerClassName: string;
  onClick: () => void;
}

function MonthSummaryRow({
  label,
  value,
  valueClassName,
  containerClassName,
  onClick,
}: MonthSummaryRowProps) {
  return (
    <div className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${containerClassName}`}>
      <span className="text-sm text-[#5C3A3A]">
        {label}
      </span>

      <div className="flex items-center gap-3">
        <span className={`font-bold ${valueClassName}`}>
          {value}
        </span>

        <button
          type="button"
          onClick={onClick}
          className={`text-xs font-semibold ${valueClassName} hover:opacity-80`}
        >
          Ver
        </button>
      </div>
    </div>
  );
}

interface MonthStatusCardProps {
  icon: LucideIcon;
  title: string;
  value: number;
  color: string;
  onClick: () => void;
}

function MonthStatusCard({
  icon: Icon,
  title,
  value,
  color,
  onClick,
}: MonthStatusCardProps) {
  return (
    <div className="p-3 bg-[#FFFDFB] rounded-xl border border-[#E8D5C4]/70">
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${color}`} />

        <span className="text-xs text-[#5C3A3A]/70">
          {title}
        </span>
      </div>

      <div className="flex items-center justify-between">
        <p className="font-bold text-[#2D1A1A]">
          {value}
        </p>

        <button
          type="button"
          onClick={onClick}
          className="text-xs font-semibold text-[#9B4D6B] hover:text-[#7C3254]"
        >
          Ver
        </button>
      </div>
    </div>
  );
}

interface QuickActionButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  className: string;
}

function QuickActionButton({
  icon: Icon,
  label,
  onClick,
  className,
}: QuickActionButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full py-3 text-white rounded-xl font-semibold flex items-center justify-center gap-2 transition-colors ${className}`}
    >
      <Icon className="w-5 h-5" />
      {label}
    </button>
  );
}

function DashboardSkeleton() {
  return (
    <div className="w-full max-w-full overflow-hidden">
      <div className="mb-6 sm:mb-8">
        <div className="h-3 w-36 rounded bg-[#F9F1F5] animate-pulse mb-3" />
        <div className="h-8 w-48 rounded bg-[#F9F1F5] animate-pulse mb-3" />
        <div className="h-4 w-full max-w-lg rounded bg-[#F9F1F5] animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 sm:gap-5 mb-6 sm:mb-8">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#F9F1F5] animate-pulse mb-4" />
            <div className="h-3 w-28 rounded bg-[#F9F1F5] animate-pulse mb-3" />
            <div className="h-8 w-20 rounded bg-[#F9F1F5] animate-pulse mb-3" />
            <div className="h-3 w-32 rounded bg-[#F9F1F5] animate-pulse" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="bg-white rounded-2xl shadow-sm border border-[#E8D5C4] p-5 sm:p-6"
          >
            <div className="h-6 w-40 rounded bg-[#F9F1F5] animate-pulse mb-4" />
            <div className="space-y-3">
              <div className="h-12 rounded-xl bg-[#F9F1F5] animate-pulse" />
              <div className="h-12 rounded-xl bg-[#F9F1F5] animate-pulse" />
              <div className="h-12 rounded-xl bg-[#F9F1F5] animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
