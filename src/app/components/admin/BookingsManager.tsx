import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import {
  CalendarX,
  Filter,
  History,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  auth,
  bookings,
  clients,
  panelUsers,
  services,
  type AttendanceConfirmationStatus,
  type BookingRecord,
  type BookingStatus,
  type ClientRecord,
  type EmployeeRecord,
  type PaymentStatus,
  type ServiceRecord,
} from '../../../utils/api';
import { adminRealtime, type RealtimeEvent } from '../../../utils/realtime';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { BookingCard } from './BookingCard';
import { BookingsManagerFilters } from './BookingsManagerFilters';
import {
  BookingsSkeleton,
  QuickFilterButton,
} from './BookingsManagerParts';
import {
  BookingDetailsModal,
  CompleteBookingModal,
  CreateBookingModal,
  ResolveBookingModal,
  ScheduleBookingModal,
} from './BookingsManagerModals';
import { EmptyState } from './EmptyState';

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

interface BookingsManagerProps {
  initialFilter?: BookingDashboardFilter | null;
}

type PeriodFilter = 'all' | 'today' | 'upcoming' | 'customDate' | 'customMonth';
type StatusFilter = 'all' | BookingStatus;
type PaymentFilter = 'all' | PaymentStatus;
type AttendanceFilter = 'all' | AttendanceConfirmationStatus;
type BusinessFilter = 'all' | 'needs_action' | 'attendance_due';
type ViewMode = 'active' | 'history' | 'all';
type SortBy = 'client' | 'service' | 'date' | 'status' | 'attendance' | 'value' | 'discount' | 'total';
type SortDirection = 'asc' | 'desc';

interface AdvancedFilters {
  search: string;
  viewMode: ViewMode;
  period: PeriodFilter;
  customDate: string;
  month: number;
  year: number;
  status: StatusFilter;
  paymentStatus: PaymentFilter;
  attendanceStatus: AttendanceFilter;
  businessFilter: BusinessFilter;
  sortBy: SortBy;
  sortDirection: SortDirection;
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

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const normalizeText = (value: string) => {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
};

const createDefaultFilters = (): AdvancedFilters => {
  const today = new Date();

  return {
    search: '',
    viewMode: 'active',
    period: 'all',
    customDate: '',
    month: today.getMonth() + 1,
    year: today.getFullYear(),
    status: 'all',
    paymentStatus: 'all',
    attendanceStatus: 'all',
    businessFilter: 'all',
    sortBy: 'date',
    sortDirection: 'asc',
  };
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

const formatBookingDate = (date: string) => {
  return format(new Date(`${date}T00:00:00`), 'dd/MM/yyyy', { locale: ptBR });
};

const timeToMinutesValue = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return 0;
  }

  return hour * 60 + minute;
};

const minutesToTimeValue = (totalMinutes: number) => {
  const normalizedMinutes = Math.max(totalMinutes, 0);
  const hour = Math.floor(normalizedMinutes / 60);
  const minute = normalizedMinutes % 60;

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

const addMinutesToTime = (time: string, minutes: number) => {
  return minutesToTimeValue(timeToMinutesValue(time) + minutes);
};

const getBookingEndTime = (booking: BookingRecord) => {
  const bookingWithEndTime = booking as BookingRecord & { endTime?: string };

  return bookingWithEndTime.endTime || addMinutesToTime(booking.time, booking.serviceDuration);
};

const getBookingDurationMinutes = (booking: BookingRecord) => {
  return Math.max(timeToMinutesValue(getBookingEndTime(booking)) - timeToMinutesValue(booking.time), 0);
};

const getBookingTimeRange = (booking: BookingRecord) => {
  return `${booking.time} às ${getBookingEndTime(booking)}`;
};

const getTimeRangeFromStart = (time: string, durationMinutes: number) => {
  return `${time} às ${addMinutesToTime(time, durationMinutes)}`;
};

const formatDateTime = (value?: string) => {
  if (!value) return '';

  try {
    return format(new Date(value), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  } catch {
    return value;
  }
};

const getMonthName = (monthValue: number) => {
  return monthOptions.find((month) => month.value === monthValue)?.label ?? String(monthValue);
};

const isBookingInMonth = (booking: BookingRecord, month?: number, year?: number) => {
  if (!month || !year) return true;

  const [bookingYear, bookingMonth] = booking.date.split('-').map(Number);

  return bookingMonth === month && bookingYear === year;
};

const getBookingStartDate = (booking: BookingRecord) => {
  return new Date(`${booking.date}T${booking.time}:00`);
};

const getWhatsAppNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '');

  if (digits.startsWith('55')) {
    return digits;
  }

  return `55${digits}`;
};

const statusLabels: Record<BookingStatus, string> = {
  pending: 'Em aberto',
  completed: 'Atendimento concluído',
  cancelled: 'Cancelado',
  no_show: 'Cliente não compareceu',
};

const attendanceLabels: Record<AttendanceConfirmationStatus, string> = {
  pending: 'Aguardando confirmação',
  confirmed: 'Confirmado pelo cliente',
  no_response: 'Aguardando confirmação',
};

const paymentLabels: Record<PaymentStatus, string> = {
  pending: 'Pagamento pendente',
  paid: 'Pagamento pago',
  refunded: 'Valor reembolsado',
};

const REALTIME_BOOKING_EVENTS = new Set([
  'new_booking',
  'booking_updated',
  'booking_cancelled',
  'schedule_updated',
  'service_updated',
  'client_updated',
  'client_phone_change_approved',
  'client_phone_change_rejected',
  'admin_notification_created',
  'admin_notification_read',
  'admin_notification_read_all',
]);

const REALTIME_AVAILABLE_TIMES_EVENTS = new Set([
  'new_booking',
  'booking_updated',
  'booking_cancelled',
  'schedule_updated',
  'service_updated',
]);

const shouldRefreshBookings = (event: RealtimeEvent) => {
  return REALTIME_BOOKING_EVENTS.has(event.type);
};

const shouldRefreshAvailableTimes = (event: RealtimeEvent) => {
  return REALTIME_AVAILABLE_TIMES_EVENTS.has(event.type);
};

export function BookingsManager({ initialFilter = null }: BookingsManagerProps) {
  const [allBookings, setAllBookings] = useState<BookingRecord[]>([]);
  const [allClients, setAllClients] = useState<ClientRecord[]>([]);
  const [allServices, setAllServices] = useState<ServiceRecord[]>([]);
  const [allEmployees, setAllEmployees] = useState<EmployeeRecord[]>([]);
  const initialUrlParams = new URLSearchParams(window.location.search);
  const [selectedEmployeeFilter, setSelectedEmployeeFilter] = useState(initialUrlParams.get('employeeId') ?? 'all');
  const [highlightBookingId, setHighlightBookingId] = useState(initialUrlParams.get('bookingId') ?? '');
  const [availableTimes, setAvailableTimes] = useState<string[]>([]);
  const realtimeRefreshTimeoutRef = useRef<number | null>(null);
  const realtimeAvailableTimesTimeoutRef = useRef<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [loadingFormOptions, setLoadingFormOptions] = useState(false);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [creatingBooking, setCreatingBooking] = useState(false);

  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>(createDefaultFilters);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  const [detailsBooking, setDetailsBooking] = useState<BookingRecord | null>(null);
  const [completeBooking, setCompleteBooking] = useState<BookingRecord | null>(null);
  const [resolveBooking, setResolveBooking] = useState<BookingRecord | null>(null);
  const [scheduleBooking, setScheduleBooking] = useState<BookingRecord | null>(null);
  const [updatingSchedule, setUpdatingSchedule] = useState(false);

  const [discountValue, setDiscountValue] = useState('0');
  const [resolveStatus, setResolveStatus] = useState<'cancelled' | 'no_show'>('cancelled');

  const currentUser = auth.getUser();
  const isAdminUser = Boolean(currentUser?.isAdmin);
  const currentEmployeeId = currentUser?.isEmployee ? String(currentUser.id) : '';

  const [newBooking, setNewBooking] = useState({
    clientId: '',
    serviceId: '',
    employeeId: isAdminUser ? '' : currentEmployeeId,
    date: '',
    time: '',
    notes: '',
  });

  const [scheduleForm, setScheduleForm] = useState({
    date: '',
    time: '',
    endTime: '',
  });

  useEffect(() => {
    loadBookings();
    if (isAdminUser) {
      void loadEmployees();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadBookings({ silent: true, forceRefresh: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEmployeeFilter]);

  useEffect(() => {
    const dateFromUrl = initialUrlParams.get('date');
    if (dateFromUrl) {
      setAdvancedFilters((current) => ({
        ...current,
        viewMode: 'all',
        period: 'customDate',
        customDate: dateFromUrl,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!initialFilter) return;

    setAdvancedFilters((current) => dashboardFilterToAdvancedFilters(initialFilter, current));
  }, [initialFilter]);

  useEffect(() => {
    if (showCreateModal && newBooking.date && newBooking.serviceId && (newBooking.employeeId || !isAdminUser)) {
      loadAvailableTimes();
      return;
    }

    setAvailableTimes([]);
    setNewBooking((current) => {
      if (!current.time) return current;
      return { ...current, time: '' };
    });
  }, [showCreateModal, newBooking.date, newBooking.serviceId, newBooking.employeeId, isAdminUser]);

  const dashboardFilterToAdvancedFilters = (
    dashboardFilter: BookingDashboardFilter,
    current: AdvancedFilters,
  ): AdvancedFilters => {
    const nextFilters: AdvancedFilters = {
      ...createDefaultFilters(),
      sortBy: current.sortBy,
      sortDirection: current.sortDirection,
    };

    if (dashboardFilter.kind === 'today') {
      return {
        ...nextFilters,
        viewMode: 'all',
        period: 'today',
      };
    }

    if (dashboardFilter.kind === 'upcoming') {
      return {
        ...nextFilters,
        viewMode: 'active',
        period: 'upcoming',
      };
    }

    if (dashboardFilter.kind === 'needs_action') {
      return {
        ...nextFilters,
        viewMode: 'active',
        businessFilter: 'needs_action',
      };
    }

    if (dashboardFilter.kind === 'attendance_due') {
      return {
        ...nextFilters,
        viewMode: 'active',
        businessFilter: 'attendance_due',
      };
    }

    if (dashboardFilter.kind === 'total_paid') {
      return {
        ...nextFilters,
        viewMode: 'history',
        status: 'completed',
        paymentStatus: 'paid',
      };
    }

    if (dashboardFilter.kind === 'receivable') {
      return {
        ...nextFilters,
        viewMode: 'history',
        status: 'completed',
        paymentStatus: 'pending',
      };
    }

    if (dashboardFilter.kind === 'month') {
      return {
        ...nextFilters,
        viewMode: 'all',
        period: 'customMonth',
        month: dashboardFilter.month ?? nextFilters.month,
        year: dashboardFilter.year ?? nextFilters.year,
      };
    }

    if (dashboardFilter.kind === 'month_paid') {
      return {
        ...nextFilters,
        viewMode: 'history',
        period: 'customMonth',
        month: dashboardFilter.month ?? nextFilters.month,
        year: dashboardFilter.year ?? nextFilters.year,
        status: 'completed',
        paymentStatus: 'paid',
      };
    }

    if (dashboardFilter.kind === 'month_receivable') {
      return {
        ...nextFilters,
        viewMode: 'history',
        period: 'customMonth',
        month: dashboardFilter.month ?? nextFilters.month,
        year: dashboardFilter.year ?? nextFilters.year,
        status: 'completed',
        paymentStatus: 'pending',
      };
    }

    if (dashboardFilter.kind === 'month_status') {
      return {
        ...nextFilters,
        viewMode: dashboardFilter.status === 'pending' ? 'active' : 'history',
        period: 'customMonth',
        month: dashboardFilter.month ?? nextFilters.month,
        year: dashboardFilter.year ?? nextFilters.year,
        status: dashboardFilter.status ?? 'all',
        paymentStatus: dashboardFilter.paymentStatus ?? 'all',
      };
    }

    return nextFilters;
  };

  const loadBookings = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    const silent = options?.silent ?? false;

    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const data = await bookings.admin.list({
        forceRefresh: options?.forceRefresh,
        employeeId: isAdminUser ? selectedEmployeeFilter : undefined,
      });
      setAllBookings(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar agendamentos:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar agendamentos.'));

      if (!silent) {
        setAllBookings([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadEmployees = async () => {
    try {
      const data = await panelUsers.employees({ forceRefresh: true });
      setAllEmployees(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar profissionais:', error);
    }
  };

  const loadFormOptions = async (options?: { forceRefresh?: boolean }) => {
    setLoadingFormOptions(true);

    try {
      const [clientsData, servicesData, employeesData] = await Promise.all([
        clients.list({ forceRefresh: options?.forceRefresh }),
        services.admin.list({ forceRefresh: options?.forceRefresh }),
        isAdminUser ? panelUsers.employees({ forceRefresh: options?.forceRefresh }) : Promise.resolve([]),
      ]);

      setAllClients(clientsData);
      setAllEmployees(employeesData);
      setAllServices(servicesData.filter((service) => service.active));
    } catch (error: unknown) {
      console.error('Erro ao carregar dados do formulário:', error);
      toast.error(getErrorMessage(error, 'Erro ao carregar clientes e serviços.'));
    } finally {
      setLoadingFormOptions(false);
    }
  };

  const loadAvailableTimes = async () => {
    if (!newBooking.date || !newBooking.serviceId) return;

    const employeeId = isAdminUser ? newBooking.employeeId : currentEmployeeId;

    if (!employeeId) return;

    setLoadingTimes(true);

    try {
      const response = await bookings.getAvailable(newBooking.date, newBooking.serviceId, employeeId);
      setAvailableTimes(response.availableTimes);

      setNewBooking((current) => ({
        ...current,
        time: '',
      }));
    } catch (error: unknown) {
      console.error('Erro ao carregar horários:', error);
      setAvailableTimes([]);
    } finally {
      setLoadingTimes(false);
    }
  };

  const scheduleRealtimeBookingsRefresh = () => {
    if (realtimeRefreshTimeoutRef.current) {
      window.clearTimeout(realtimeRefreshTimeoutRef.current);
    }

    realtimeRefreshTimeoutRef.current = window.setTimeout(() => {
      realtimeRefreshTimeoutRef.current = null;

      void loadBookings({
        silent: true,
        forceRefresh: true,
      });
    }, 300);
  };

  const scheduleRealtimeAvailableTimesRefresh = () => {
    if (!showCreateModal || !newBooking.date || !newBooking.serviceId || (isAdminUser && !newBooking.employeeId)) {
      return;
    }

    if (realtimeAvailableTimesTimeoutRef.current) {
      window.clearTimeout(realtimeAvailableTimesTimeoutRef.current);
    }

    realtimeAvailableTimesTimeoutRef.current = window.setTimeout(() => {
      realtimeAvailableTimesTimeoutRef.current = null;
      void loadAvailableTimes();
    }, 350);
  };

  useEffect(() => {
    adminRealtime.connect();

    const unsubscribe = adminRealtime.subscribe((event) => {
      if (shouldRefreshBookings(event)) {
        scheduleRealtimeBookingsRefresh();
      }

      if (shouldRefreshAvailableTimes(event)) {
        scheduleRealtimeAvailableTimesRefresh();
      }
    });

    return () => {
      unsubscribe();

      if (realtimeRefreshTimeoutRef.current) {
        window.clearTimeout(realtimeRefreshTimeoutRef.current);
        realtimeRefreshTimeoutRef.current = null;
      }

      if (realtimeAvailableTimesTimeoutRef.current) {
        window.clearTimeout(realtimeAvailableTimesTimeoutRef.current);
        realtimeAvailableTimesTimeoutRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCreateModal, newBooking.date, newBooking.serviceId, newBooking.employeeId, isAdminUser]);

  const applyAdvancedFilters = (items: BookingRecord[]) => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const now = new Date();
    const search = normalizeText(advancedFilters.search.trim());

    let result = [...items];

    if (advancedFilters.viewMode === 'active') {
      result = result.filter((booking) => booking.status === 'pending');
    }

    if (advancedFilters.viewMode === 'history') {
      result = result.filter((booking) => booking.status !== 'pending');
    }

    if (search) {
      result = result.filter((booking) => {
        const searchable = normalizeText(
          [
            booking.clientName,
            booking.clientPhone,
            booking.clientEmail ?? '',
            booking.serviceName,
            booking.employeeName ?? '',
            booking.date,
            booking.time,
          ].join(' '),
        );

        return searchable.includes(search);
      });
    }

    if (advancedFilters.period === 'today') {
      result = result.filter((booking) => booking.date === today);
    }

    if (advancedFilters.period === 'upcoming') {
      result = result.filter(
        (booking) =>
          booking.status === 'pending' &&
          getBookingStartDate(booking) > now,
      );
    }

    if (advancedFilters.period === 'customDate' && advancedFilters.customDate) {
      result = result.filter((booking) => booking.date === advancedFilters.customDate);
    }

    if (advancedFilters.period === 'customMonth') {
      result = result.filter((booking) =>
        isBookingInMonth(booking, advancedFilters.month, advancedFilters.year),
      );
    }

    if (advancedFilters.status !== 'all') {
      result = result.filter((booking) => booking.status === advancedFilters.status);
    }

    if (advancedFilters.paymentStatus !== 'all') {
      result = result.filter((booking) => booking.paymentStatus === advancedFilters.paymentStatus);
    }

    if (advancedFilters.attendanceStatus !== 'all') {
      result = result.filter(
        (booking) => booking.attendanceConfirmationStatus === advancedFilters.attendanceStatus,
      );
    }

    if (advancedFilters.businessFilter === 'needs_action') {
      result = result.filter((booking) => booking.needsAction);
    }

    if (advancedFilters.businessFilter === 'attendance_due') {
      result = result.filter((booking) => booking.attendanceConfirmationDue);
    }

    return result;
  };

  const getSortValue = (booking: BookingRecord, sortBy: SortBy) => {
    if (sortBy === 'client') return booking.clientName.toLowerCase();
    if (sortBy === 'service') return booking.serviceName.toLowerCase();
    if (sortBy === 'date') return `${booking.date} ${booking.time}`;
    if (sortBy === 'status') return statusLabels[booking.status].toLowerCase();
    if (sortBy === 'attendance') return attendanceLabels[booking.attendanceConfirmationStatus].toLowerCase();
    if (sortBy === 'value') return booking.paymentAmount;
    if (sortBy === 'discount') return booking.discountAmount;
    if (sortBy === 'total') return booking.finalAmount;

    return '';
  };

  const sortBookings = (items: BookingRecord[]) => {
    const direction = advancedFilters.sortDirection === 'asc' ? 1 : -1;

    return [...items].sort((a, b) => {
      const valueA = getSortValue(a, advancedFilters.sortBy);
      const valueB = getSortValue(b, advancedFilters.sortBy);

      let comparison = 0;

      if (typeof valueA === 'number' && typeof valueB === 'number') {
        comparison = valueA - valueB;
      } else {
        comparison = String(valueA).localeCompare(String(valueB), 'pt-BR');
      }

      if (comparison !== 0) {
        return comparison * direction;
      }

      return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`, 'pt-BR');
    });
  };

  const filteredBookings = useMemo(() => {
    const filtered = applyAdvancedFilters(allBookings);
    return sortBookings(filtered);
  }, [allBookings, advancedFilters]);

  useEffect(() => {
    if (!highlightBookingId || allBookings.length === 0) return;

    const booking = allBookings.find((item) => item.id === highlightBookingId);
    if (booking) {
      setDetailsBooking(booking);
      setHighlightBookingId('');
    }
  }, [allBookings, highlightBookingId]);

  const selectedNewBookingService = useMemo(() => {
    return allServices.find((service) => service.id === newBooking.serviceId) ?? null;
  }, [allServices, newBooking.serviceId]);

  const summary = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const now = new Date();

    return {
      active: allBookings.filter((booking) => booking.status === 'pending').length,
      today: allBookings.filter((booking) => booking.date === today).length,
      upcoming: allBookings.filter(
        (booking) => booking.status === 'pending' && getBookingStartDate(booking) > now,
      ).length,
      attendanceDue: allBookings.filter((booking) => booking.attendanceConfirmationDue).length,
      needsAction: allBookings.filter((booking) => booking.needsAction).length,
      history: allBookings.filter((booking) => booking.status !== 'pending').length,
    };
  }, [allBookings]);

  const updateAdvancedFilters = (updates: Partial<AdvancedFilters>) => {
    setAdvancedFilters((current) => ({
      ...current,
      ...updates,
    }));
  };

  const handleQuickFilter = (
    type:
      | 'active'
      | 'history'
      | 'all'
      | 'today'
      | 'upcoming'
      | 'needs_action'
      | 'attendance_due'
      | 'completed'
      | 'cancelled'
      | 'no_show',
  ) => {
    const defaultFilters = createDefaultFilters();

    if (type === 'active') {
      setAdvancedFilters(defaultFilters);
      return;
    }

    if (type === 'history') {
      setAdvancedFilters({
        ...defaultFilters,
        viewMode: 'history',
      });
      return;
    }

    if (type === 'all') {
      setAdvancedFilters({
        ...defaultFilters,
        viewMode: 'all',
      });
      return;
    }

    if (type === 'today') {
      setAdvancedFilters({
        ...defaultFilters,
        viewMode: 'all',
        period: 'today',
      });
      return;
    }

    if (type === 'upcoming') {
      setAdvancedFilters({
        ...defaultFilters,
        period: 'upcoming',
      });
      return;
    }

    if (type === 'needs_action') {
      setAdvancedFilters({
        ...defaultFilters,
        businessFilter: 'needs_action',
      });
      return;
    }

    if (type === 'attendance_due') {
      setAdvancedFilters({
        ...defaultFilters,
        businessFilter: 'attendance_due',
      });
      return;
    }

    if (type === 'completed') {
      setAdvancedFilters({
        ...defaultFilters,
        viewMode: 'history',
        status: 'completed',
      });
      return;
    }

    if (type === 'cancelled') {
      setAdvancedFilters({
        ...defaultFilters,
        viewMode: 'history',
        status: 'cancelled',
      });
      return;
    }

    if (type === 'no_show') {
      setAdvancedFilters({
        ...defaultFilters,
        viewMode: 'history',
        status: 'no_show',
      });
    }
  };

  const handleClearFilters = () => {
    setAdvancedFilters(createDefaultFilters());
  };

  const handleSortByColumn = (sortBy: SortBy) => {
    setAdvancedFilters((current) => ({
      ...current,
      sortBy,
      sortDirection:
        current.sortBy === sortBy && current.sortDirection === 'asc'
          ? 'desc'
          : 'asc',
    }));
  };

  const resetCreateForm = () => {
    setNewBooking({
      clientId: '',
      serviceId: '',
      employeeId: isAdminUser ? '' : currentEmployeeId,
      date: '',
      time: '',
      notes: '',
    });
    setAvailableTimes([]);
  };

  const openCreateModal = async () => {
    resetCreateForm();
    setShowCreateModal(true);
    await loadFormOptions();
  };

  const handleCreateBooking = async () => {
    const employeeId = isAdminUser ? newBooking.employeeId : currentEmployeeId;

    if (!newBooking.clientId || !newBooking.serviceId || !employeeId || !newBooking.date || !newBooking.time) {
      toast.error('Selecione cliente, serviço, profissional, data e horário.');
      return;
    }

    setCreatingBooking(true);

    try {
      await bookings.admin.create({
        clientId: newBooking.clientId,
        serviceId: newBooking.serviceId,
        employeeId,
        date: newBooking.date,
        time: newBooking.time,
        notes: newBooking.notes,
      });

      toast.success('Agendamento criado com sucesso.');
      resetCreateForm();
      setShowCreateModal(false);
      await loadBookings({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao criar agendamento'));
    } finally {
      setCreatingBooking(false);
    }
  };

  const openScheduleModal = (booking: BookingRecord) => {
    setScheduleBooking(booking);
    setScheduleForm({
      date: booking.date,
      time: booking.time,
      endTime: getBookingEndTime(booking),
    });
  };

  const handleUpdateSchedule = async () => {
    if (!scheduleBooking) return;

    if (!scheduleForm.date || !scheduleForm.time || !scheduleForm.endTime) {
      toast.error('Informe data, horário inicial e horário final.');
      return;
    }

    if (timeToMinutesValue(scheduleForm.endTime) <= timeToMinutesValue(scheduleForm.time)) {
      toast.error('O horário final precisa ser maior que o horário inicial.');
      return;
    }

    setUpdatingSchedule(true);

    try {
      const updatedBooking = await bookings.admin.updateSchedule(scheduleBooking.id, {
        date: scheduleForm.date,
        time: scheduleForm.time,
        endTime: scheduleForm.endTime,
      });

      setScheduleBooking(null);

      if (detailsBooking?.id === updatedBooking.id) {
        setDetailsBooking(updatedBooking);
      }

      await loadBookings({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao ajustar horário do agendamento'));
    } finally {
      setUpdatingSchedule(false);
    }
  };

  const openCompleteModal = (booking: BookingRecord) => {
    if (getBookingStartDate(booking) > new Date()) {
      toast.warning('Esse agendamento ainda não chegou no horário. Aguarde o atendimento para concluir.');
      return;
    }

    setDiscountValue(String(booking.discountAmount || 0));
    setCompleteBooking(booking);
  };

  const handleCompleteBooking = async () => {
    if (!completeBooking) return;

    const discount = Number(discountValue || 0);

    if (Number.isNaN(discount) || discount < 0) {
      toast.warning('Informe um desconto válido.');
      return;
    }

    if (discount > completeBooking.paymentAmount) {
      toast.warning('O desconto não pode ser maior que o valor do agendamento.');
      return;
    }

    try {
      await bookings.admin.complete(completeBooking.id, discount);
      setCompleteBooking(null);
      setDiscountValue('0');
      await loadBookings({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao concluir agendamento'));
    }
  };

  const openResolveModal = (booking: BookingRecord) => {
    setResolveBooking(booking);
    setResolveStatus('cancelled');
  };

  const handleResolveBooking = async () => {
    if (!resolveBooking) return;

    try {
      await bookings.admin.resolve(resolveBooking.id, resolveStatus);
      setResolveBooking(null);
      setResolveStatus('cancelled');
      await loadBookings({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao resolver agendamento'));
    }
  };

  const handleAttendanceChange = async (
    booking: BookingRecord,
    status: AttendanceConfirmationStatus,
  ) => {
    try {
      await bookings.admin.updateAttendance(booking.id, status);
      await loadBookings({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao atualizar confirmação de presença'));
    }
  };

  const openAttendanceWhatsApp = async (booking: BookingRecord) => {
    const whatsappNumber = getWhatsAppNumber(booking.clientPhone);

    const confirmUrl = booking.confirmationToken
      ? `${window.location.origin}/confirmar/${booking.confirmationToken}`
      : '';

    const message = `Olá, ${booking.clientName}! Tudo certo para seu atendimento na JuMakeup?

Serviço: ${booking.serviceName}
Data: ${formatBookingDate(booking.date)}
Horário: ${getBookingTimeRange(booking)}
${confirmUrl ? `\nConfirme sua presença ou cancele pelo link:\n${confirmUrl}` : '\nPode confirmar sua presença, por favor? ✨'}`;

    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, '_blank');

    try {
      await bookings.admin.markAttendanceMessageSent(booking.id);
      await loadBookings({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      console.error('Erro ao marcar mensagem enviada:', error);
    }
  };

  const getStatusBadge = (booking: BookingRecord) => {
    if (booking.status === 'pending' && booking.needsAction) {
      return {
        label: 'Resolver agora',
        className: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]',
      };
    }

    if (booking.status === 'pending' && booking.attendanceConfirmationDue) {
      return {
        label: 'Confirmar cliente',
        className: 'bg-[#FFF8E6] text-[#8A6517] border-[#EFD991]',
      };
    }

    if (booking.status === 'pending') {
      return {
        label: 'Em aberto',
        className: 'bg-[#F9F1F5] text-[#9B4D6B] border-[#E8D5C4]',
      };
    }

    if (booking.status === 'completed') {
      return {
        label: 'Concluído',
        className: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
      };
    }

    if (booking.status === 'cancelled') {
      return {
        label: 'Cancelado',
        className: 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]',
      };
    }

    return {
      label: 'Não compareceu',
      className: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECACA]',
    };
  };

  const getAttendanceBadge = (status: AttendanceConfirmationStatus) => {
    if (status === 'confirmed') {
      return 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
    }

    if (status === 'no_response') {
      return 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]';
    }

    return 'bg-[#F9F1F5] text-[#5C3A3A] border-[#E8D5C4]';
  };

  const getReminderLabel = (booking: BookingRecord) => {
    if (booking.reminderEmailSentAt) {
      return `Lembrete enviado em ${formatDateTime(booking.reminderEmailSentAt)}`;
    }

    if (booking.status === 'pending') {
      return 'Será enviado automaticamente quando faltar até 1 hora.';
    }

    return 'Lembrete não enviado.';
  };

  const getActiveFilterCount = () => {
    let count = 0;

    if (advancedFilters.search.trim()) count += 1;
    if (advancedFilters.viewMode !== 'active') count += 1;
    if (advancedFilters.period !== 'all') count += 1;
    if (advancedFilters.status !== 'all') count += 1;
    if (advancedFilters.paymentStatus !== 'all') count += 1;
    if (advancedFilters.attendanceStatus !== 'all') count += 1;
    if (advancedFilters.businessFilter !== 'all') count += 1;

    return count;
  };

  const getActiveFilterLabel = () => {
    const labels: string[] = [];

    if (advancedFilters.viewMode === 'active') labels.push('Em aberto');
    if (advancedFilters.viewMode === 'history') labels.push('Histórico');
    if (advancedFilters.viewMode === 'all') labels.push('Todos');

    if (advancedFilters.search.trim()) {
      labels.push(`Busca: ${advancedFilters.search.trim()}`);
    }

    if (advancedFilters.period === 'today') {
      labels.push('Hoje');
    }

    if (advancedFilters.period === 'upcoming') {
      labels.push('Próximos');
    }

    if (advancedFilters.period === 'customDate' && advancedFilters.customDate) {
      labels.push(`Data: ${formatBookingDate(advancedFilters.customDate)}`);
    }

    if (advancedFilters.period === 'customMonth') {
      labels.push(`${getMonthName(advancedFilters.month)}/${advancedFilters.year}`);
    }

    if (advancedFilters.businessFilter === 'needs_action') {
      labels.push('Pendentes de ação');
    }

    if (advancedFilters.businessFilter === 'attendance_due') {
      labels.push('Confirmar presença');
    }

    if (advancedFilters.status !== 'all') {
      labels.push(`Status: ${statusLabels[advancedFilters.status]}`);
    }

    if (advancedFilters.paymentStatus !== 'all') {
      labels.push(`Pagamento: ${paymentLabels[advancedFilters.paymentStatus]}`);
    }

    if (advancedFilters.attendanceStatus !== 'all') {
      labels.push(`Presença: ${attendanceLabels[advancedFilters.attendanceStatus]}`);
    }

    return labels.join(' • ');
  };

  const activeFilterCount = getActiveFilterCount();
  const activeFilterLabel = getActiveFilterLabel();
  const showInitialSkeleton = loading && allBookings.length === 0;

  return (
    <div className="w-full max-w-full overflow-hidden">
      <section className="admin-hero-panel mb-5 sm:mb-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E8D5C4] bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9B4D6B]">
              Central de atendimento
            </div>

            <h2 className="max-w-3xl text-2xl font-bold leading-tight text-[#2D1A1A] sm:text-3xl">
              Resolva agendamentos sem perder o contexto.
            </h2>

            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#5C3A3A]/70 sm:text-base">
              Use os filtros rápidos para ver hoje, próximos horários, confirmações pendentes e casos que precisam de ação.
            </p>

            {refreshing && (
              <div className="admin-status-pill admin-status-pill--accent mt-3">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                Atualizando dados
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
            <button
              type="button"
              onClick={() => handleQuickFilter('today')}
              className="admin-quick-tile justify-center"
            >
              Hoje <span className="text-[#9B4D6B]">{summary.today}</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFilter('attendance_due')}
              className="admin-quick-tile justify-center"
            >
              Confirmar <span className="text-[#9B4D6B]">{summary.attendanceDue}</span>
            </button>

            <button
              onClick={openCreateModal}
              className="col-span-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#9B4D6B] px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#7C3254] sm:col-span-1"
            >
              <Plus className="h-5 w-5" />
              Novo agendamento
            </button>
          </div>
        </div>
      </section>

      <div className="mb-5 rounded-3xl border border-[#E8D5C4] bg-white p-3.5 sm:p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleQuickFilter('today')}
              className="inline-flex items-center gap-2 rounded-full border border-[#E8D5C4] bg-[#FFFDFB] px-3 py-2 text-xs font-bold text-[#2D1A1A] hover:bg-[#F9F1F5] transition"
            >
              Hoje <span className="rounded-full bg-white px-2 py-0.5 text-[#9B4D6B] border border-[#E8D5C4]">{summary.today}</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFilter('attendance_due')}
              className="inline-flex items-center gap-2 rounded-full border border-[#EFD991] bg-[#FFF8E6] px-3 py-2 text-xs font-bold text-[#8A6517] hover:bg-[#FFEFBD] transition"
            >
              Confirmar <span className="rounded-full bg-white px-2 py-0.5 border border-[#EFD991]">{summary.attendanceDue}</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFilter('needs_action')}
              className="inline-flex items-center gap-2 rounded-full border border-[#FECACA] bg-[#FFF1F2] px-3 py-2 text-xs font-bold text-[#BE123C] hover:bg-[#FFE4E6] transition"
            >
              Resolver <span className="rounded-full bg-white px-2 py-0.5 border border-[#FECACA]">{summary.needsAction}</span>
            </button>

            <span className="inline-flex items-center rounded-full bg-[#F9F1F5] px-3 py-2 text-xs font-bold text-[#5C3A3A]/70">
              {filteredBookings.length} de {allBookings.length} agendamento(s)
            </span>
          </div>

          {isAdminUser && (
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
              <label className="text-xs font-bold uppercase tracking-[0.14em] text-[#C9A84C]">
                Profissional
              </label>
              <select
                value={selectedEmployeeFilter}
                onChange={(event) => setSelectedEmployeeFilter(event.target.value)}
                className="h-10 min-w-[210px] rounded-xl border border-[#E8D5C4] bg-[#FFFDFB] px-3 text-sm font-semibold text-[#2D1A1A] focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/25"
              >
                <option value="all">Todos os profissionais</option>
                {allEmployees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-4 h-4" />
            <input
              name="bookingSearch"
              type="text"
              value={advancedFilters.search}
              onChange={(e) => updateAdvancedFilters({ search: e.target.value })}
              placeholder="Buscar por cliente, telefone, e-mail, serviço ou profissional..."
              className="w-full pl-10 pr-3 py-2.5 border border-[#E8D5C4] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilterPanel(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F9F1F5] border border-[#E8D5C4] rounded-xl hover:bg-[#F0DEE7] text-sm font-semibold text-[#9B4D6B]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filtros
            {activeFilterCount > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#9B4D6B] text-white text-xs flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleClearFilters}
            className="px-4 py-2.5 rounded-xl border border-[#E8D5C4] text-[#5C3A3A] hover:bg-[#F9F1F5] text-sm font-semibold"
          >
            Limpar
          </button>
        </div>

        <div className="mt-3">
          <SegmentedTabs
            value={
              advancedFilters.period === 'upcoming'
                ? 'upcoming'
                : advancedFilters.viewMode === 'history'
                ? 'history'
                : advancedFilters.viewMode === 'active' &&
                  advancedFilters.businessFilter === 'all' &&
                  advancedFilters.period === 'all' &&
                  advancedFilters.status === 'all'
                ? 'active'
                : ''
            }
            onChange={(v) => handleQuickFilter(v as 'active' | 'upcoming' | 'history')}
            options={[
              { value: 'active', label: `Em aberto (${summary.active})` },
              { value: 'upcoming', label: `Próximos (${summary.upcoming})` },
              { value: 'history', label: `Histórico (${summary.history})` },
            ]}
          />
        </div>

        <div className="mt-3 flex flex-col gap-2 text-xs text-[#5C3A3A]/55 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex min-w-0 items-center gap-2">
            <Filter className="w-3.5 h-3.5 shrink-0 text-[#9B4D6B]" />
            <span className="truncate">{activeFilterLabel}</span>
          </div>

          {isAdminUser && selectedEmployeeFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedEmployeeFilter('all')}
              className="font-bold text-[#9B4D6B] hover:underline"
            >
              Ver todos os profissionais
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C]">
          <p className="text-sm font-semibold">
            {loadError}
          </p>

          <button
            type="button"
            onClick={() => loadBookings({ forceRefresh: true })}
            className="mt-2 text-sm underline font-semibold"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <BookingsManagerFilters
        summary={summary}
        advancedFilters={advancedFilters}
        monthOptions={monthOptions}
        activeFilterCount={activeFilterCount}
        activeFilterLabel={activeFilterLabel}
        filteredCount={filteredBookings.length}
        totalCount={allBookings.length}
        showFilterPanel={showFilterPanel}
        onOpenFilterPanel={() => setShowFilterPanel(true)}
        onCloseFilterPanel={() => setShowFilterPanel(false)}
        onQuickFilter={handleQuickFilter}
        onClearFilters={handleClearFilters}
        onUpdateFilters={updateAdvancedFilters}
        onSortByColumn={handleSortByColumn}
        renderSummary={false}
      />

      {showInitialSkeleton ? (
        <BookingsSkeleton />
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          icon={<CalendarX className="h-7 w-7" />}
          title="Nenhum agendamento encontrado."
          description={activeFilterCount > 0
            ? 'Nenhum resultado corresponde aos filtros escolhidos. Limpe os filtros ou ajuste a busca para visualizar os agendamentos.'
            : 'Assim que um agendamento for criado, ele aparecerá aqui com status, pagamento e ações rápidas.'}
          actionLabel={activeFilterCount > 0 ? 'Limpar filtros' : 'Novo agendamento'}
          onAction={activeFilterCount > 0 ? handleClearFilters : () => setShowCreateModal(true)}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
          <AnimatePresence mode="popLayout">
          {filteredBookings.map((booking) => {
            const statusBadge = getStatusBadge(booking);
            const bookingDuration = getBookingDurationMinutes(booking);
            const reminderSent = Boolean(booking.reminderEmailSentAt);

            return (
              <motion.div
                key={booking.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{
                  layout: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: 0.16 },
                  y: { duration: 0.18 },
                  scale: { duration: 0.14 },
                }}
                className="min-w-0"
              >
              <BookingCard
                booking={booking}
                statusBadge={statusBadge}
                attendanceBadgeClassName={getAttendanceBadge(booking.attendanceConfirmationStatus)}
                attendanceLabel={attendanceLabels[booking.attendanceConfirmationStatus]}
                paymentLabel={paymentLabels[booking.paymentStatus]}
                bookingDuration={bookingDuration}
                reminderSent={reminderSent}
                formatBookingDate={formatBookingDate}
                getBookingTimeRange={getBookingTimeRange}
                formatCurrency={formatCurrency}
                onViewDetails={() => setDetailsBooking(booking)}
                onAdjustSchedule={() => openScheduleModal(booking)}
                onOpenAttendanceWhatsApp={() => void openAttendanceWhatsApp(booking)}
                onAttendanceChange={(status) => void handleAttendanceChange(booking, status)}
                onRequestComplete={() => openCompleteModal(booking)}
                onRequestResolve={() => openResolveModal(booking)}
              />
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      )}

      <CreateBookingModal
        open={showCreateModal}
        loadingFormOptions={loadingFormOptions}
        creatingBooking={creatingBooking}
        loadingTimes={loadingTimes}
        newBooking={newBooking}
        allClients={allClients}
        allServices={allServices}
        allEmployees={allEmployees}
        isAdminUser={isAdminUser}
        currentEmployeeId={currentEmployeeId}
        availableTimes={availableTimes}
        selectedNewBookingService={selectedNewBookingService}
        onNewBookingChange={setNewBooking}
        onClose={() => {
          resetCreateForm();
          setShowCreateModal(false);
        }}
        onSubmit={handleCreateBooking}
        formatCurrency={formatCurrency}
        getTimeRangeFromStart={getTimeRangeFromStart}
      />

      <CompleteBookingModal
        booking={completeBooking}
        discountValue={discountValue}
        onDiscountChange={setDiscountValue}
        onClose={() => setCompleteBooking(null)}
        onSubmit={handleCompleteBooking}
        formatCurrency={formatCurrency}
      />

      <ResolveBookingModal
        booking={resolveBooking}
        resolveStatus={resolveStatus}
        onResolveStatusChange={setResolveStatus}
        isFutureBooking={resolveBooking ? getBookingStartDate(resolveBooking) > new Date() : false}
        onClose={() => setResolveBooking(null)}
        onSubmit={handleResolveBooking}
        formatBookingDate={formatBookingDate}
        getBookingTimeRange={getBookingTimeRange}
      />

      <ScheduleBookingModal
        booking={scheduleBooking}
        scheduleForm={scheduleForm}
        onScheduleFormChange={setScheduleForm}
        updatingSchedule={updatingSchedule}
        onClose={() => setScheduleBooking(null)}
        onSubmit={handleUpdateSchedule}
        formatBookingDate={formatBookingDate}
        getBookingTimeRange={getBookingTimeRange}
        timeToMinutesValue={timeToMinutesValue}
      />

      <BookingDetailsModal
        booking={detailsBooking}
        statusLabels={statusLabels}
        attendanceLabels={attendanceLabels}
        paymentLabels={paymentLabels}
        onClose={() => setDetailsBooking(null)}
        onOpenAttendanceWhatsApp={openAttendanceWhatsApp}
        onAttendanceChange={(booking, status) => {
          void handleAttendanceChange(booking, status);
          setDetailsBooking(null);
        }}
        onRequestComplete={(booking) => {
          if (getBookingStartDate(booking) > new Date()) {
            toast.warning('Esse agendamento ainda não chegou no horário. Aguarde o atendimento para concluir.');
            return;
          }

          setDetailsBooking(null);
          openCompleteModal(booking);
        }}
        onRequestResolve={(booking) => {
          setDetailsBooking(null);
          openResolveModal(booking);

          if (getBookingStartDate(booking) > new Date()) {
            setResolveStatus('cancelled');
          }
        }}
        onRequestSchedule={(booking) => {
          setDetailsBooking(null);
          openScheduleModal(booking);
        }}
        getStatusBadge={getStatusBadge}
        getAttendanceBadge={getAttendanceBadge}
        getReminderLabel={getReminderLabel}
        formatDateTime={formatDateTime}
        formatBookingDate={formatBookingDate}
        getBookingTimeRange={getBookingTimeRange}
        getBookingDurationMinutes={getBookingDurationMinutes}
        formatCurrency={formatCurrency}
      />
    </div>
  );
}