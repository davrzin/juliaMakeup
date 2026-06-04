export const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
export const API_HOST = isLocalHost ? 'localhost' : window.location.hostname;
export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? `http://${API_HOST}:3002/api`;

export const DEFAULT_CACHE_TTL_MS = 60_000;
export const SHORT_CACHE_TTL_MS = 20_000;

export const ADMIN_SESSION_EXPIRED_EVENT = 'admin-session-expired';

export type ApiCacheEntry<T> = {
  value: T;
  expiresAt: number;
};

export type ApiCacheOptions = {
  forceRefresh?: boolean;
  ttlMs?: number;
};

export const apiCacheStore = new Map<string, ApiCacheEntry<unknown>>();
export const pendingRequests = new Map<string, Promise<unknown>>();

export const apiCache = {
  clear: () => {
    apiCacheStore.clear();
    pendingRequests.clear();
  },

  invalidate: (prefixes: string[]) => {
    for (const key of Array.from(apiCacheStore.keys())) {
      if (prefixes.some((prefix) => key.startsWith(prefix))) {
        apiCacheStore.delete(key);
      }
    }

    for (const key of Array.from(pendingRequests.keys())) {
      if (prefixes.some((prefix) => key.startsWith(prefix))) {
        pendingRequests.delete(key);
      }
    }
  },
};

export function getCachedValue<T>(cacheKey: string): T | null {
  const cached = apiCacheStore.get(cacheKey) as ApiCacheEntry<T> | undefined;

  if (!cached) {
    return null;
  }

  if (Date.now() > cached.expiresAt) {
    apiCacheStore.delete(cacheKey);
    return null;
  }

  return cached.value;
}

export function setCachedValue<T>(cacheKey: string, value: T, ttlMs: number) {
  apiCacheStore.set(cacheKey, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export async function cachedApiCall<T>(
  cacheKey: string,
  endpoint: string,
  options: RequestInit = {},
  cacheOptions: ApiCacheOptions = {},
): Promise<T> {
  const forceRefresh = cacheOptions.forceRefresh ?? false;
  const ttlMs = cacheOptions.ttlMs ?? DEFAULT_CACHE_TTL_MS;

  if (!forceRefresh) {
    const cached = getCachedValue<T>(cacheKey);

    if (cached !== null) {
      return cached;
    }

    const pending = pendingRequests.get(cacheKey) as Promise<T> | undefined;

    if (pending) {
      return pending;
    }
  }

  const request = apiCall<T>(endpoint, options)
    .then((data) => {
      setCachedValue(cacheKey, data, ttlMs);
      return data;
    })
    .finally(() => {
      pendingRequests.delete(cacheKey);
    });

  pendingRequests.set(cacheKey, request);

  return request;
}

export interface EmployeeRecord {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  active: boolean;
}

export interface ServiceInput {
  name: string;
  description: string;
  duration: number;
  price: number;
  image?: string;
  active: boolean;
  employeeIds?: string[];
}

export interface ServiceRecord extends ServiceInput {
  id: string;
  employeeIds: string[];
  employees: EmployeeRecord[];
}

export interface ClientInput {
  name: string;
  phone: string;
  phoneVerified?: boolean;
  email: string;
  emailVerified?: boolean;
  birthDate?: string;
  cpf?: string;
  street?: string;
  notes?: string;
}

export interface ClientUpdateInput {
  name: string;
  email?: string;
  birthDate?: string;
  cpf?: string;
  street?: string;
  notes?: string;
}

export interface ClientRecord extends ClientInput {
  id: string;
  phoneVerified: boolean;
  pendingPhone?: string;
  phoneChangeRequestedAt?: string;
  emailVerified: boolean;
  createdAt?: string;
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  noShowBookings: number;
  totalSpent: number;
  lastBookingDate?: string;
}

export interface PortfolioInput {
  title: string;
  description?: string;
  images: string[];
  category: string;
  featured: boolean;
  active: boolean;
}

export interface PortfolioRecord extends PortfolioInput {
  id: string;
}

export interface TestimonialInput {
  clientName: string;
  clientPhoto?: string;
  rating: number;
  comment: string;
  active: boolean;
}

export interface ClientTestimonialInput {
  clientId: string;
  bookingId: string;
  rating: number;
  comment: string;
}

export interface TestimonialRecord extends TestimonialInput {
  id: string;
  bookingId?: string;
  clientId?: string;
  serviceName?: string;
  createdAt?: string;
}

export interface UploadImageResponse {
  id: number;
  url: string;
  filename: string;
  contentType: string;
}

export type BookingStatus = 'pending' | 'cancelled' | 'completed' | 'no_show';
export type PaymentStatus = 'pending' | 'paid' | 'refunded';
export type AttendanceConfirmationStatus = 'pending' | 'confirmed' | 'no_response';

export interface BookingInput {
  clientId: string;
  clientName?: string;
  clientPhone?: string;
  serviceId: string;
  employeeId?: string;
  date: string;
  time: string;
  notes?: string;
}

export interface BookingRecord extends BookingInput {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  serviceName: string;
  employeeId?: string;
  employeeName?: string;
  serviceDuration: number;
  endTime: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentAmount: number;
  discountAmount: number;
  finalAmount: number;
  attendanceConfirmationStatus: AttendanceConfirmationStatus;
  attendanceConfirmationSentAt?: string;
  attendanceConfirmedAt?: string;
  reminderEmailSentAt?: string;
  isOverdue: boolean;
  needsAction: boolean;
  attendanceConfirmationDue: boolean;
  testimonialId?: string;
  testimonialSubmitted: boolean;
  confirmationToken?: string;
}

export interface BookingAdminUpdate {
  status?: BookingStatus;
  paymentStatus?: PaymentStatus;
  discountAmount?: number;
  attendanceConfirmationStatus?: AttendanceConfirmationStatus;
  notes?: string;
}

export interface AvailableTimesResponse {
  availableTimes: string[];
}

export interface DashboardBookingItem {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  serviceName: string;
  employeeId?: string;
  employeeName?: string;
  serviceDuration: number;
  date: string;
  time: string;
  endTime: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  amount: number;
  attendanceConfirmationStatus: AttendanceConfirmationStatus;
  attendanceConfirmationDue: boolean;
  needsAction: boolean;
}

export interface DashboardStats {
  totalBookings: number;
  todayBookings: number;
  monthBookings: number;
  totalClients: number;
  totalRevenue: number;
  monthRevenue: number;
  receivableAmount: number;
  monthReceivableAmount: number;
  pendingPayments: number;
  upcomingBookings: number;
  pendingActionBookings: number;
  attendanceConfirmationDue: number;
  completedMonthBookings: number;
  cancelledMonthBookings: number;
  noShowMonthBookings: number;
  selectedMonth: number;
  selectedYear: number;
  accountsReceivable: DashboardBookingItem[];
  todaySchedule: DashboardBookingItem[];
  pendingActionSchedule: DashboardBookingItem[];
  attendanceConfirmationSchedule: DashboardBookingItem[];
}

export interface BookingScheduleUpdate {
  date?: string;
  time?: string;
  endTime?: string;
}

export interface AgendaSettingsRecord {
  id: string;
  agendaOpen: boolean;
  closedMessage: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  slotIntervalMinutes: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AgendaSettingsUpdate {
  agendaOpen?: boolean;
  closedMessage?: string;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  slotIntervalMinutes?: number;
}

export interface WorkingHourRecord {
  id: string;
  employeeId?: string;
  weekday: number;
  active: boolean;
  startTime?: string;
  endTime?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkingHourUpdate {
  weekday: number;
  active: boolean;
  startTime?: string;
  endTime?: string;
}

export interface ScheduleBlockInput {
  employeeId?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  allDay: boolean;
  reason?: string;
  active: boolean;
}

export interface ScheduleBlockUpdate {
  employeeId?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  reason?: string | null;
  active?: boolean;
}

export interface ScheduleBlockRecord extends ScheduleBlockInput {
  id: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ScheduleDaySlotRecord {
  time: string;
  endTime: string;
  status: 'available' | 'booked' | string;
  available: boolean;
  bookingId?: string;
  clientName?: string;
  serviceName?: string;
}

export interface ScheduleDaySummaryRecord {
  date: string;
  employeeId?: string;
  employeeName?: string;
  slots: ScheduleDaySlotRecord[];
}

export interface ScheduleConfigRecord {
  settings: AgendaSettingsRecord;
  workingHours: WorkingHourRecord[];
  blocks: ScheduleBlockRecord[];
}

export interface PublicScheduleStatus {
  agendaOpen: boolean;
  maintenanceMode: boolean;
  message?: string | null;
}

export interface SiteSettingsRecord {
  heroImageUrl?: string | null;
  heroImagePositionX?: number | null;
  heroImagePositionY?: number | null;
  updatedAt?: string | null;
}

export interface AdminSessionRecord {
  id: string;
  deviceLabel: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt?: string | null;
  lastSeenAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
  current: boolean;
}

export interface AdminNotificationRecord {
  id: string;
  type: string;
  title: string;
  message: string;
  bookingId?: string;
  read: boolean;
  createdAt?: string;
  readAt?: string;
}

export interface UnreadNotificationsResponse {
  count: number;
}

export interface LoginResponse {
  access_token?: string;
  token_type?: string;
}

export interface AdminLoginStartResponse {
  requiresOtp: boolean;
  email: string;
  expiresInSeconds: number;
  message: string;
  devCode?: string | null;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  isAdmin: boolean;
  isEmployee: boolean;
  active: boolean;
}

export interface PanelUserInput {
  name: string;
  email: string;
  password?: string;
  phone?: string | null;
  isAdmin: boolean;
  isEmployee: boolean;
  active: boolean;
}

export interface PanelUserRecord extends AdminUser {}

export interface OtpSendResponse {
  devCode?: string;
}

export interface OtpVerifyResponse {
  clientId?: number | null;
  clientExists: boolean;
  email: string;
  name?: string | null;
  phone?: string | null;
}

export type ApiErrorPayload = {
  detail?: string | Array<{ loc?: Array<string | number>; msg?: string; type?: string }>;
  error?: string;
};

export type RawBookingRecord = {
  id: number;
  client_id: number;
  client_name: string;
  client_phone: string;
  client_email?: string | null;
  service_id: number;
  service_name: string;
  employee_id?: number | null;
  employee_name?: string | null;
  service_duration: number;
  date: string;
  time: string;
  end_time?: string | null;
  status: BookingStatus;
  payment_status: PaymentStatus;
  payment_amount: number;
  discount_amount?: number | null;
  final_amount?: number | null;
  attendance_confirmation_status: AttendanceConfirmationStatus;
  attendance_confirmation_sent_at?: string | null;
  attendance_confirmed_at?: string | null;
  reminder_email_sent_at?: string | null;
  is_overdue: boolean;
  needs_action: boolean;
  attendance_confirmation_due: boolean;
  testimonial_id?: number | null;
  testimonial_submitted?: boolean | null;
  notes?: string | null;
  confirmation_token?: string | null;
};

export type RawEmployeeRecord = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  active?: boolean | null;
};

export type RawServiceRecord = {
  id: number;
  name: string;
  description: string;
  duration: number;
  price: number;
  image?: string | null;
  active: boolean;
  employee_ids?: number[] | null;
  employees?: RawEmployeeRecord[] | null;
};

export type RawClientRecord = {
  id: number;
  name: string;
  phone: string;
  phone_verified?: boolean | null;
  pending_phone?: string | null;
  phone_change_requested_at?: string | null;
  email: string;
  email_verified?: boolean | null;
  birth_date?: string | null;
  cpf?: string | null;
  street?: string | null;
  notes?: string | null;
  created_at?: string | null;
  total_bookings?: number | null;
  completed_bookings?: number | null;
  cancelled_bookings?: number | null;
  no_show_bookings?: number | null;
  total_spent?: number | null;
  last_booking_date?: string | null;
};

export type RawPortfolioRecord = {
  id: number;
  title: string;
  description?: string | null;
  images?: string[] | null;
  category: string;
  featured: boolean;
  active: boolean;
};

export type RawTestimonialRecord = {
  id: number;
  clientName?: string;
  client_name?: string;
  clientPhoto?: string | null;
  client_photo?: string | null;
  rating: number;
  comment: string;
  active: boolean;
  bookingId?: number | null;
  booking_id?: number | null;
  clientId?: number | null;
  client_id?: number | null;
  serviceName?: string | null;
  service_name?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
};

export type RawDashboardBookingItem = {
  id: number;
  client_name: string;
  client_phone: string;
  client_email?: string | null;
  service_name: string;
  employee_id?: number | null;
  employee_name?: string | null;
  service_duration: number;
  date: string;
  time: string;
  end_time?: string | null;
  status: BookingStatus;
  payment_status: PaymentStatus;
  amount: number;
  attendance_confirmation_status: AttendanceConfirmationStatus;
  attendance_confirmation_due: boolean;
  needs_action: boolean;
};

export type RawDashboardStats = {
  totalBookings: number;
  todayBookings: number;
  monthBookings: number;
  totalClients: number;
  totalRevenue: number;
  monthRevenue: number;
  receivableAmount: number;
  monthReceivableAmount: number;
  pendingPayments: number;
  upcomingBookings: number;
  pendingActionBookings: number;
  attendanceConfirmationDue: number;
  completedMonthBookings: number;
  cancelledMonthBookings: number;
  noShowMonthBookings: number;
  selectedMonth: number;
  selectedYear: number;
  accountsReceivable: RawDashboardBookingItem[];
  todaySchedule: RawDashboardBookingItem[];
  pendingActionSchedule: RawDashboardBookingItem[];
  attendanceConfirmationSchedule: RawDashboardBookingItem[];
};

export type RawAgendaSettingsRecord = {
  id: number;
  agenda_open: boolean;
  closed_message: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  slot_interval_minutes: number;
  created_at?: string | null;
  updated_at?: string | null;
};

export type RawWorkingHourRecord = {
  id: number;
  employee_id?: number | null;
  weekday: number;
  active: boolean;
  start_time?: string | null;
  end_time?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type RawScheduleBlockRecord = {
  id: number;
  employee_id?: number | null;
  date: string;
  start_time?: string | null;
  end_time?: string | null;
  all_day: boolean;
  reason?: string | null;
  active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
};

export type RawScheduleConfigRecord = {
  settings: RawAgendaSettingsRecord;
  working_hours: RawWorkingHourRecord[];
  blocks: RawScheduleBlockRecord[];
};

export type RawPublicScheduleStatus = {
  agenda_open: boolean;
  maintenance_mode: boolean;
  message?: string | null;
};

export type RawSiteSettingsRecord = {
  heroImageUrl?: string | null;
  hero_image_url?: string | null;
  heroImagePositionX?: number | null;
  hero_image_position_x?: number | null;
  heroImagePositionY?: number | null;
  hero_image_position_y?: number | null;
  updatedAt?: string | null;
  updated_at?: string | null;
};

export type RawPanelUserRecord = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  is_admin?: boolean | null;
  is_employee?: boolean | null;
  active?: boolean | null;
};

export type RawScheduleDaySlotRecord = {
  time: string;
  end_time: string;
  status: string;
  available: boolean;
  booking_id?: number | null;
  client_name?: string | null;
  service_name?: string | null;
};

export type RawScheduleDaySummaryRecord = {
  date: string;
  employee_id?: number | null;
  employee_name?: string | null;
  slots: RawScheduleDaySlotRecord[];
};

export type RawAdminSessionRecord = {
  id: number;
  deviceLabel?: string | null;
  device_label?: string | null;
  userAgent?: string | null;
  user_agent?: string | null;
  ipAddress?: string | null;
  ip_address?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
  lastSeenAt?: string | null;
  last_seen_at?: string | null;
  expiresAt?: string | null;
  expires_at?: string | null;
  revokedAt?: string | null;
  revoked_at?: string | null;
  current?: boolean | null;
};

export type RawAdminNotificationRecord = {
  id: number;
  type: string;
  title: string;
  message: string;
  booking_id?: number | null;
  read: boolean;
  created_at?: string | null;
  read_at?: string | null;
};

export const cacheKeys = {
  servicesPublic: 'services:public',
  servicesAdmin: 'services:admin',
  serviceEmployees: (serviceId: string) => `services:employees:${serviceId}`,
  panelUsers: 'admin:users',
  employees: 'admin:employees',
  clientsList: 'clients:list',
  clientDetail: (id: string) => `clients:detail:${id}`,
  bookingsAdmin: 'bookings:admin',
  clientBookings: (clientId: string) => `bookings:client:${clientId}`,
  dashboard: (month?: number, year?: number) => `dashboard:${month ?? 'current'}:${year ?? 'current'}`,
  schedulePublicStatus: 'schedule:public-status',
  siteSettingsPublic: 'site-settings:public',
  siteSettingsAdmin: 'site-settings:admin',
  scheduleConfig: (employeeId?: string) => `schedule:admin-config:${employeeId ?? 'default'}`,
  scheduleBlocks: (employeeId?: string, includeInactive?: boolean) => `schedule:admin-blocks:${employeeId ?? 'default'}:${includeInactive ? 'all' : 'active'}`,
  scheduleDaySummary: (date: string, employeeId?: string) => `schedule:day-summary:${date}:${employeeId ?? 'default'}`,
  adminNotifications: (includeRead?: boolean, limit?: number) => `admin-notifications:${includeRead ? 'all' : 'unread'}:${limit ?? 30}`,
  adminNotificationsUnreadCount: 'admin-notifications:unread-count',
  portfolioPublic: 'content:portfolio:public',
  portfolioAdmin: 'content:portfolio:admin',
  testimonialsPublic: 'content:testimonials:public',
  testimonialsAdmin: 'content:testimonials:admin',
};

export const invalidateAfterBookingChange = () => {
  apiCache.invalidate(['bookings:', 'dashboard:', 'clients:']);
};

export const invalidateAfterClientChange = () => {
  apiCache.invalidate(['clients:', 'bookings:', 'dashboard:']);
};

export const invalidateAfterServiceChange = () => {
  apiCache.invalidate(['services:', 'bookings:', 'dashboard:']);
};

export const invalidateAfterPortfolioChange = () => {
  apiCache.invalidate(['content:portfolio:']);
};

export const invalidateAfterTestimonialChange = () => {
  apiCache.invalidate(['content:testimonials:']);
};

export const invalidateAfterScheduleChange = () => {
  apiCache.invalidate(['schedule:', 'bookings:', 'dashboard:']);
};

export const invalidateAfterNotificationChange = () => {
  apiCache.invalidate(['admin-notifications:']);
};

export const invalidateAfterSiteSettingsChange = () => {
  apiCache.invalidate(['site-settings:']);
};

export const toEmployeeRecord = (employee: RawEmployeeRecord): EmployeeRecord => ({
  id: String(employee.id),
  name: employee.name,
  email: employee.email,
  phone: employee.phone ?? null,
  active: employee.active ?? true,
});

export const toServiceRecord = (service: RawServiceRecord): ServiceRecord => ({
  id: String(service.id),
  name: service.name,
  description: service.description,
  duration: service.duration,
  price: service.price,
  image: service.image ?? undefined,
  active: service.active,
  employeeIds: (service.employee_ids ?? []).map(String),
  employees: (service.employees ?? []).map(toEmployeeRecord),
});

export const toClientRecord = (client: RawClientRecord): ClientRecord => ({
  id: String(client.id),
  name: client.name,
  phone: client.phone,
  phoneVerified: Boolean(client.phone_verified),
  pendingPhone: client.pending_phone ?? undefined,
  phoneChangeRequestedAt: client.phone_change_requested_at ?? undefined,
  email: client.email,
  emailVerified: Boolean(client.email_verified),
  birthDate: client.birth_date ?? undefined,
  cpf: client.cpf ?? undefined,
  street: client.street ?? undefined,
  notes: client.notes ?? undefined,
  createdAt: client.created_at ?? undefined,
  totalBookings: client.total_bookings ?? 0,
  completedBookings: client.completed_bookings ?? 0,
  cancelledBookings: client.cancelled_bookings ?? 0,
  noShowBookings: client.no_show_bookings ?? 0,
  totalSpent: client.total_spent ?? 0,
  lastBookingDate: client.last_booking_date ?? undefined,
});

export const toBookingRecord = (booking: RawBookingRecord): BookingRecord => {
  const discountAmount = booking.discount_amount ?? 0;
  const finalAmount = booking.final_amount ?? Math.max(booking.payment_amount - discountAmount, 0);

  return {
    id: String(booking.id),
    clientId: String(booking.client_id),
    clientName: booking.client_name,
    clientPhone: booking.client_phone,
    clientEmail: booking.client_email ?? undefined,
    serviceId: String(booking.service_id),
    serviceName: booking.service_name,
    employeeId: booking.employee_id != null ? String(booking.employee_id) : undefined,
    employeeName: booking.employee_name ?? undefined,
    serviceDuration: booking.service_duration,
    date: booking.date,
    time: booking.time,
    endTime: booking.end_time ?? booking.time,
    status: booking.status,
    paymentStatus: booking.payment_status,
    paymentAmount: booking.payment_amount,
    discountAmount,
    finalAmount,
    attendanceConfirmationStatus: booking.attendance_confirmation_status,
    attendanceConfirmationSentAt: booking.attendance_confirmation_sent_at ?? undefined,
    attendanceConfirmedAt: booking.attendance_confirmed_at ?? undefined,
    reminderEmailSentAt: booking.reminder_email_sent_at ?? undefined,
    isOverdue: booking.is_overdue,
    needsAction: booking.needs_action,
    attendanceConfirmationDue: booking.attendance_confirmation_due,
    testimonialId: booking.testimonial_id ? String(booking.testimonial_id) : undefined,
    testimonialSubmitted: Boolean(booking.testimonial_submitted),
    notes: booking.notes ?? undefined,
    confirmationToken: booking.confirmation_token ?? undefined,
  };
};

export const toDashboardBookingItem = (item: RawDashboardBookingItem): DashboardBookingItem => ({
  id: String(item.id),
  clientName: item.client_name,
  clientPhone: item.client_phone,
  clientEmail: item.client_email ?? undefined,
  serviceName: item.service_name,
  employeeId: item.employee_id != null ? String(item.employee_id) : undefined,
  employeeName: item.employee_name ?? undefined,
  serviceDuration: item.service_duration,
  date: item.date,
  time: item.time,
  endTime: item.end_time ?? item.time,
  status: item.status,
  paymentStatus: item.payment_status,
  amount: item.amount,
  attendanceConfirmationStatus: item.attendance_confirmation_status,
  attendanceConfirmationDue: item.attendance_confirmation_due,
  needsAction: item.needs_action,
});

export const toDashboardStats = (stats: RawDashboardStats): DashboardStats => ({
  ...stats,
  accountsReceivable: stats.accountsReceivable.map(toDashboardBookingItem),
  todaySchedule: stats.todaySchedule.map(toDashboardBookingItem),
  pendingActionSchedule: stats.pendingActionSchedule.map(toDashboardBookingItem),
  attendanceConfirmationSchedule: stats.attendanceConfirmationSchedule.map(toDashboardBookingItem),
});

export const toAgendaSettingsRecord = (settings: RawAgendaSettingsRecord): AgendaSettingsRecord => ({
  id: String(settings.id),
  agendaOpen: settings.agenda_open,
  closedMessage: settings.closed_message,
  maintenanceMode: settings.maintenance_mode,
  maintenanceMessage: settings.maintenance_message,
  slotIntervalMinutes: settings.slot_interval_minutes,
  createdAt: settings.created_at ?? undefined,
  updatedAt: settings.updated_at ?? undefined,
});

export const toWorkingHourRecord = (item: RawWorkingHourRecord): WorkingHourRecord => ({
  id: String(item.id),
  employeeId: item.employee_id != null ? String(item.employee_id) : undefined,
  weekday: item.weekday,
  active: item.active,
  startTime: item.start_time ?? undefined,
  endTime: item.end_time ?? undefined,
  createdAt: item.created_at ?? undefined,
  updatedAt: item.updated_at ?? undefined,
});

export const toScheduleBlockRecord = (item: RawScheduleBlockRecord): ScheduleBlockRecord => ({
  id: String(item.id),
  employeeId: item.employee_id != null ? String(item.employee_id) : undefined,
  date: item.date,
  startTime: item.start_time ?? undefined,
  endTime: item.end_time ?? undefined,
  allDay: item.all_day,
  reason: item.reason ?? undefined,
  active: item.active,
  createdAt: item.created_at ?? undefined,
  updatedAt: item.updated_at ?? undefined,
});

export const toScheduleConfigRecord = (config: RawScheduleConfigRecord): ScheduleConfigRecord => ({
  settings: toAgendaSettingsRecord(config.settings),
  workingHours: config.working_hours.map(toWorkingHourRecord),
  blocks: config.blocks.map(toScheduleBlockRecord),
});

export const toPublicScheduleStatus = (status: RawPublicScheduleStatus): PublicScheduleStatus => ({
  agendaOpen: status.agenda_open,
  maintenanceMode: status.maintenance_mode,
  message: status.message ?? undefined,
});

export const toSiteSettingsRecord = (item: RawSiteSettingsRecord): SiteSettingsRecord => ({
  heroImageUrl: item.heroImageUrl ?? item.hero_image_url ?? null,
  heroImagePositionX: item.heroImagePositionX ?? item.hero_image_position_x ?? 60,
  heroImagePositionY: item.heroImagePositionY ?? item.hero_image_position_y ?? 50,
  updatedAt: item.updatedAt ?? item.updated_at ?? null,
});

export const toAdminSessionRecord = (item: RawAdminSessionRecord): AdminSessionRecord => ({
  id: String(item.id),
  deviceLabel: item.deviceLabel ?? item.device_label ?? 'Dispositivo desconhecido',
  userAgent: item.userAgent ?? item.user_agent ?? null,
  ipAddress: item.ipAddress ?? item.ip_address ?? null,
  createdAt: item.createdAt ?? item.created_at ?? null,
  lastSeenAt: item.lastSeenAt ?? item.last_seen_at ?? null,
  expiresAt: item.expiresAt ?? item.expires_at ?? null,
  revokedAt: item.revokedAt ?? item.revoked_at ?? null,
  current: Boolean(item.current),
});

export const toPanelUserRecord = (user: RawPanelUserRecord): PanelUserRecord => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone ?? null,
  role: user.role,
  isAdmin: Boolean(user.is_admin || user.role === 'admin'),
  isEmployee: Boolean(user.is_employee),
  active: user.active ?? true,
});

export const toScheduleDaySummaryRecord = (item: RawScheduleDaySummaryRecord): ScheduleDaySummaryRecord => ({
  date: item.date,
  employeeId: item.employee_id != null ? String(item.employee_id) : undefined,
  employeeName: item.employee_name ?? undefined,
  slots: (item.slots ?? []).map((slot) => ({
    time: slot.time,
    endTime: slot.end_time,
    status: slot.status,
    available: slot.available,
    bookingId: slot.booking_id != null ? String(slot.booking_id) : undefined,
    clientName: slot.client_name ?? undefined,
    serviceName: slot.service_name ?? undefined,
  })),
});

export const toAdminNotificationRecord = (notification: RawAdminNotificationRecord): AdminNotificationRecord => ({
  id: String(notification.id),
  type: notification.type,
  title: notification.title,
  message: notification.message,
  bookingId: notification.booking_id != null ? String(notification.booking_id) : undefined,
  read: notification.read,
  createdAt: notification.created_at ?? undefined,
  readAt: notification.read_at ?? undefined,
});

export const toRawAgendaSettingsUpdate = (updates: AgendaSettingsUpdate) => ({
  agenda_open: updates.agendaOpen,
  closed_message: updates.closedMessage,
  maintenance_mode: updates.maintenanceMode,
  maintenance_message: updates.maintenanceMessage,
  slot_interval_minutes: updates.slotIntervalMinutes,
});

export const toRawWorkingHourUpdate = (item: WorkingHourUpdate) => ({
  weekday: item.weekday,
  active: item.active,
  start_time: item.startTime ?? null,
  end_time: item.endTime ?? null,
});

export const toRawScheduleBlockInput = (item: ScheduleBlockInput) => ({
  employee_id: item.employeeId ? Number(item.employeeId) : undefined,
  date: item.date,
  start_time: item.startTime || null,
  end_time: item.endTime || null,
  all_day: item.allDay,
  reason: item.reason || null,
  active: item.active,
});

export const toRawScheduleBlockUpdate = (item: ScheduleBlockUpdate) => ({
  employee_id: item.employeeId ? Number(item.employeeId) : undefined,
  date: item.date,
  start_time: item.startTime,
  end_time: item.endTime,
  all_day: item.allDay,
  reason: item.reason,
  active: item.active,
});

export const toPortfolioRecord = (item: RawPortfolioRecord): PortfolioRecord => ({
  id: String(item.id),
  title: item.title,
  description: item.description ?? undefined,
  images: item.images ?? [],
  category: item.category,
  featured: item.featured,
  active: item.active,
});

export const toTestimonialRecord = (testimonial: RawTestimonialRecord): TestimonialRecord => ({
  id: String(testimonial.id),
  clientName: testimonial.clientName ?? testimonial.client_name ?? '',
  clientPhoto: testimonial.clientPhoto ?? testimonial.client_photo ?? undefined,
  rating: testimonial.rating,
  comment: testimonial.comment,
  active: testimonial.active,
  bookingId: testimonial.bookingId || testimonial.booking_id ? String(testimonial.bookingId ?? testimonial.booking_id) : undefined,
  clientId: testimonial.clientId || testimonial.client_id ? String(testimonial.clientId ?? testimonial.client_id) : undefined,
  serviceName: testimonial.serviceName ?? testimonial.service_name ?? undefined,
  createdAt: testimonial.createdAt ?? testimonial.created_at ?? undefined,
});

export const formatApiErrorMessage = (payload: ApiErrorPayload | string | null | undefined): string => {
  if (!payload) {
    return 'Erro na requisição';
  }

  if (typeof payload === 'string') {
    return payload.trim() || 'Erro na requisição';
  }

  if (typeof payload.error === 'string' && payload.error.trim()) {
    return payload.error;
  }

  if (typeof payload.detail === 'string' && payload.detail.trim()) {
    return payload.detail;
  }

  if (Array.isArray(payload.detail) && payload.detail.length > 0) {
    return payload.detail
      .map((item) => {
        const field = item.loc?.slice(1).join('.') ?? '';
        return field ? `${field}: ${item.msg ?? 'Erro de validação'}` : item.msg ?? 'Erro de validação';
      })
      .join('; ');
  }

  return 'Erro na requisição';
};

export async function parseResponse<T>(response: Response): Promise<T & ApiErrorPayload> {
  const contentType = response.headers.get('content-type') ?? '';

  if (response.status === 204) {
    return {} as T & ApiErrorPayload;
  }

  if (contentType.includes('application/json')) {
    return (await response.json()) as T & ApiErrorPayload;
  }

  const text = await response.text();

  return {
    detail: text || 'Erro na requisição',
  } as T & ApiErrorPayload;
}

export function clearStoredAdminSession(options: { notify?: boolean } = {}) {
  localStorage.removeItem('adminToken');
  localStorage.removeItem('adminUser');
  apiCache.clear();

  if (options.notify) {
    window.dispatchEvent(new CustomEvent(ADMIN_SESSION_EXPIRED_EVENT));
  }
}

export async function apiCall<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('adminToken');

  const headers = new Headers(options.headers);
  const bodyIsFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (options.body && !bodyIsFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await parseResponse<T>(response);

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearStoredAdminSession({ notify: true });
    }

    throw new Error(formatApiErrorMessage(data));
  }

  return data as T;
}

// ============================================
// AUTENTICAÇÃO
// ============================================

export const saveAdminSession = async (token: string) => {
  localStorage.setItem('adminToken', token);

  const rawUser = await apiCall<RawPanelUserRecord>('/auth/me');
  const user = toPanelUserRecord(rawUser);

  localStorage.setItem('adminUser', JSON.stringify(user));

  return user;
};

export type AuthenticatedLoginResponse = LoginResponse & {
  access_token: string;
};

export const hasAccessToken = (
  data: LoginResponse | AdminLoginStartResponse,
): data is AuthenticatedLoginResponse => {
  return 'access_token' in data && typeof data.access_token === 'string' && data.access_token.length > 0;
};

