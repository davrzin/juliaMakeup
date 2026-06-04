import { apiCall } from './core';

export interface BookingConfirmView {
  clientFirstName: string;
  serviceName: string;
  professionalName: string | null;
  date: string;
  dateLabel: string;
  time: string;
  endTime: string;
  status: string;
  attendanceStatus: string;
}

export interface ConfirmActionResult {
  ok: boolean;
  status: string;
  attendanceStatus: string;
  message: string;
}

const enc = (token: string) => encodeURIComponent(token);

export const bookingConfirmation = {
  get: (token: string) =>
    apiCall<BookingConfirmView>(`/bookings/confirm/${enc(token)}`),

  confirm: (token: string) =>
    apiCall<ConfirmActionResult>(`/bookings/confirm/${enc(token)}/confirm`, {
      method: 'POST',
    }),

  cancel: (token: string) =>
    apiCall<ConfirmActionResult>(`/bookings/confirm/${enc(token)}/cancel`, {
      method: 'POST',
    }),
};
