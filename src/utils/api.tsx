// Índice da API — re-exporta a base e os módulos de domínio.
// Mantido como api.tsx para que todos os imports existentes
// (`from '../utils/api'`) continuem funcionando sem mudanças.

export * from './api/core';

export { auth } from './api/auth';
export { panelUsers } from './api/users';
export { otp } from './api/otp';
export { services } from './api/services';
export { clients } from './api/clients';
export { bookings } from './api/bookings';
export { dashboard } from './api/dashboard';
export { schedule } from './api/schedule';
export { adminNotifications } from './api/notifications';
export { content } from './api/content';

export { bookingConfirmation } from './api/confirmation';
export type { BookingConfirmView, ConfirmActionResult } from './api/confirmation';
