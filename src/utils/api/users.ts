import type {
  ApiCacheOptions,
  PanelUserInput,
  RawEmployeeRecord,
  RawPanelUserRecord,
} from './core';
import {
  apiCache,
  apiCall,
  cacheKeys,
  cachedApiCall,
  toEmployeeRecord,
  toPanelUserRecord,
} from './core';

export const panelUsers = {
  list: async (options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawPanelUserRecord[]>(
      cacheKeys.panelUsers,
      '/admin/users',
      {},
      options,
    );

    return data.map(toPanelUserRecord);
  },

  employees: async (options?: ApiCacheOptions & { includeInactive?: boolean }) => {
    const includeInactive = options?.includeInactive ?? false;

    const data = await cachedApiCall<RawEmployeeRecord[]>(
      `${cacheKeys.employees}:${includeInactive ? 'all' : 'active'}`,
      `/admin/users/employees?include_inactive=${includeInactive}`,
      {},
      options,
    );

    return data.map(toEmployeeRecord);
  },

  create: async (user: PanelUserInput) => {
    const data = await apiCall<RawPanelUserRecord>('/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        name: user.name,
        email: user.email,
        password: user.password,
        phone: user.phone || null,
        is_admin: user.isAdmin,
        is_employee: user.isEmployee,
        active: user.active,
      }),
    });

    apiCache.invalidate(['admin:users', 'admin:employees', 'services:']);

    return toPanelUserRecord(data);
  },

  update: async (id: string | number, user: Partial<PanelUserInput>) => {
    const data = await apiCall<RawPanelUserRecord>(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: user.name,
        email: user.email,
        password: user.password || undefined,
        phone: user.phone ?? null,
        is_admin: user.isAdmin,
        is_employee: user.isEmployee,
        active: user.active,
      }),
    });

    apiCache.invalidate(['admin:users', 'admin:employees', 'services:', 'bookings:', 'schedule:']);

    return toPanelUserRecord(data);
  },

  deactivate: async (id: string | number) => {
    const data = await apiCall<RawPanelUserRecord>(`/admin/users/${id}/deactivate`, { method: 'PUT' });
    apiCache.invalidate(['admin:users', 'admin:employees', 'services:', 'bookings:', 'schedule:']);
    return toPanelUserRecord(data);
  },

  activate: async (id: string | number) => {
    const data = await apiCall<RawPanelUserRecord>(`/admin/users/${id}/activate`, { method: 'PUT' });
    apiCache.invalidate(['admin:users', 'admin:employees', 'services:', 'bookings:', 'schedule:']);
    return toPanelUserRecord(data);
  },
};

// ============================================
// OTP POR E-MAIL
// ============================================

