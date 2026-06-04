import type {
  ApiCacheOptions,
  RawDashboardStats,
} from './core';
import {
  SHORT_CACHE_TTL_MS,
  cacheKeys,
  cachedApiCall,
  toDashboardStats,
} from './core';

export const dashboard = {
  getStats: async (month?: number, year?: number, options?: ApiCacheOptions) => {
    const query = month && year ? `?month=${month}&year=${year}` : '';

    const data = await cachedApiCall<RawDashboardStats>(
      cacheKeys.dashboard(month, year),
      `/admin/dashboard${query}`,
      {},
      {
        ttlMs: SHORT_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh,
      },
    );

    return toDashboardStats(data);
  },
};

// ============================================
// AGENDA
// ============================================

