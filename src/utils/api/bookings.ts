import type {
  ApiCacheOptions,
  AttendanceConfirmationStatus,
  AvailableTimesResponse,
  BookingAdminUpdate,
  BookingInput,
  BookingScheduleUpdate,
  RawBookingRecord,
} from './core';
import {
  SHORT_CACHE_TTL_MS,
  apiCall,
  cacheKeys,
  cachedApiCall,
  invalidateAfterBookingChange,
  toBookingRecord,
} from './core';

export const bookings = {
  getAvailable: async (date: string, serviceId: string, employeeId?: string) => {
    const params = new URLSearchParams({ date, serviceId });
    if (employeeId) {
      params.set('employeeId', employeeId);
    }

    return apiCall<AvailableTimesResponse>(`/bookings/available?${params.toString()}`);
  },

  create: async (booking: BookingInput) => {
    const data = await apiCall('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        client_id: Number(booking.clientId),
        service_id: Number(booking.serviceId),
        employee_id: booking.employeeId ? Number(booking.employeeId) : undefined,
        date: booking.date,
        time: booking.time,
        notes: booking.notes || null,
      }),
    });

    invalidateAfterBookingChange();

    return data;
  },

  getClientBookings: async (clientId: string, options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawBookingRecord[]>(
      cacheKeys.clientBookings(clientId),
      `/bookings/client/${clientId}`,
      {},
      {
        ttlMs: SHORT_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh,
      },
    );

    return data.map(toBookingRecord);
  },

  cancelClientBooking: async (clientId: string, bookingId: string) => {
    const data = await apiCall(`/bookings/client/${clientId}/${bookingId}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({}),
    });

    invalidateAfterBookingChange();

    return data;
  },

  admin: {
    list: async (options?: ApiCacheOptions & { employeeId?: string; date?: string; bookingId?: string }) => {
      const params = new URLSearchParams();
      if (options?.employeeId && options.employeeId !== 'all') {
        params.set('employeeId', options.employeeId);
      }
      if (options?.date) {
        params.set('date', options.date);
      }

      const query = params.toString();
      const cacheKey = `${cacheKeys.bookingsAdmin}:${options?.employeeId ?? 'all'}:${options?.date ?? 'any'}`;

      let data = await cachedApiCall<RawBookingRecord[]>(
        cacheKey,
        `/bookings/admin${query ? `?${query}` : ''}`,
        {},
        {
          ttlMs: SHORT_CACHE_TTL_MS,
          forceRefresh: options?.forceRefresh,
        },
      );

      if (options?.bookingId) {
        data = data.filter((booking) => String(booking.id) === String(options.bookingId));
      }

      return data.map(toBookingRecord);
    },

    create: async (booking: BookingInput) => {
      const data = await apiCall<RawBookingRecord>('/bookings/admin', {
        method: 'POST',
        body: JSON.stringify({
          client_id: Number(booking.clientId),
          service_id: Number(booking.serviceId),
          employee_id: booking.employeeId ? Number(booking.employeeId) : undefined,
          date: booking.date,
          time: booking.time,
          notes: booking.notes || null,
        }),
      });

      invalidateAfterBookingChange();

      return toBookingRecord(data);
    },

    update: async (id: string, updates: BookingAdminUpdate) => {
      const data = await apiCall(`/bookings/admin/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });

      invalidateAfterBookingChange();

      return data;
    },

    updateSchedule: async (id: string, updates: BookingScheduleUpdate) => {
      const data = await apiCall<RawBookingRecord>(`/bookings/admin/${id}/schedule`, {
        method: 'PUT',
        body: JSON.stringify({
          date: updates.date,
          time: updates.time,
          end_time: updates.endTime,
        }),
      });

      invalidateAfterBookingChange();

      return toBookingRecord(data);
    },

    complete: async (id: string, discountAmount: number) => {
      const data = await apiCall<RawBookingRecord>(`/bookings/admin/${id}/complete`, {
        method: 'PUT',
        body: JSON.stringify({
          discount_amount: discountAmount,
        }),
      });

      invalidateAfterBookingChange();

      return toBookingRecord(data);
    },

    resolve: async (id: string, status: 'cancelled' | 'no_show') => {
      const data = await apiCall<RawBookingRecord>(`/bookings/admin/${id}/resolve`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
        }),
      });

      invalidateAfterBookingChange();

      return toBookingRecord(data);
    },

    updateAttendance: async (id: string, status: AttendanceConfirmationStatus) => {
      const data = await apiCall<RawBookingRecord>(`/bookings/admin/${id}/attendance`, {
        method: 'PUT',
        body: JSON.stringify({
          attendance_confirmation_status: status,
        }),
      });

      invalidateAfterBookingChange();

      return toBookingRecord(data);
    },

    markAttendanceMessageSent: async (id: string) => {
      const data = await apiCall<RawBookingRecord>(`/bookings/admin/${id}/attendance-message-sent`, {
        method: 'PUT',
        body: JSON.stringify({}),
      });

      invalidateAfterBookingChange();

      return toBookingRecord(data);
    },
  },
};

// ============================================
// DASHBOARD
// ============================================

