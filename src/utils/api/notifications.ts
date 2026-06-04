import type {
  ApiCacheOptions,
  RawAdminNotificationRecord,
  UnreadNotificationsResponse,
} from './core';
import {
  SHORT_CACHE_TTL_MS,
  apiCall,
  cacheKeys,
  cachedApiCall,
  invalidateAfterNotificationChange,
  toAdminNotificationRecord,
} from './core';

export const adminNotifications = {
  list: async (options?: ApiCacheOptions & { includeRead?: boolean; limit?: number }) => {
    const includeRead = options?.includeRead ?? false;
    const limit = options?.limit ?? 30;

    const data = await cachedApiCall<RawAdminNotificationRecord[]>(
      cacheKeys.adminNotifications(includeRead, limit),
      `/admin/notifications?include_read=${includeRead}&limit=${limit}`,
      {},
      {
        ttlMs: SHORT_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh,
      },
    );

    return data.map(toAdminNotificationRecord);
  },

  getUnreadCount: async (options?: ApiCacheOptions) => {
    return cachedApiCall<UnreadNotificationsResponse>(
      cacheKeys.adminNotificationsUnreadCount,
      '/admin/notifications/unread-count',
      {},
      {
        ttlMs: SHORT_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh,
      },
    );
  },

  markRead: async (id: string, read = true) => {
    const data = await apiCall<RawAdminNotificationRecord>(`/admin/notifications/${id}/read`, {
      method: 'PUT',
      body: JSON.stringify({ read }),
    });

    invalidateAfterNotificationChange();

    return toAdminNotificationRecord(data);
  },

  markAllRead: async () => {
    const data = await apiCall('/admin/notifications/mark-all-read', {
      method: 'PUT',
      body: JSON.stringify({}),
    });

    invalidateAfterNotificationChange();

    return data;
  },
};

// ============================================
// CONTEÚDO
// ============================================

