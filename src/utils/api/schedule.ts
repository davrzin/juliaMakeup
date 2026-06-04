import type {
  AgendaSettingsUpdate,
  ApiCacheOptions,
  RawAgendaSettingsRecord,
  RawPublicScheduleStatus,
  RawScheduleBlockRecord,
  RawScheduleConfigRecord,
  RawScheduleDaySummaryRecord,
  RawWorkingHourRecord,
  ScheduleBlockInput,
  ScheduleBlockUpdate,
  WorkingHourUpdate,
} from './core';
import {
  SHORT_CACHE_TTL_MS,
  apiCall,
  cacheKeys,
  cachedApiCall,
  invalidateAfterScheduleChange,
  toAgendaSettingsRecord,
  toPublicScheduleStatus,
  toRawAgendaSettingsUpdate,
  toRawScheduleBlockInput,
  toRawScheduleBlockUpdate,
  toRawWorkingHourUpdate,
  toScheduleBlockRecord,
  toScheduleConfigRecord,
  toScheduleDaySummaryRecord,
  toWorkingHourRecord,
} from './core';

export const schedule = {
  getPublicStatus: async (options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawPublicScheduleStatus>(
      cacheKeys.schedulePublicStatus,
      '/schedule/public/status',
      {},
      {
        ttlMs: SHORT_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh,
      },
    );

    return toPublicScheduleStatus(data);
  },

  admin: {
    getConfig: async (options?: ApiCacheOptions & { employeeId?: string }) => {
      const params = new URLSearchParams();
      if (options?.employeeId && options.employeeId !== 'all') {
        params.set('employeeId', options.employeeId);
      }
      const query = params.toString();

      const data = await cachedApiCall<RawScheduleConfigRecord>(
        cacheKeys.scheduleConfig(options?.employeeId),
        `/schedule/admin/config${query ? `?${query}` : ''}`,
        {},
        {
          ttlMs: SHORT_CACHE_TTL_MS,
          forceRefresh: options?.forceRefresh,
        },
      );

      return toScheduleConfigRecord(data);
    },

    updateSettings: async (updates: AgendaSettingsUpdate) => {
      const data = await apiCall<RawAgendaSettingsRecord>('/schedule/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(toRawAgendaSettingsUpdate(updates)),
      });

      invalidateAfterScheduleChange();

      return toAgendaSettingsRecord(data);
    },

    updateWorkingHours: async (items: WorkingHourUpdate[], employeeId?: string) => {
      const query = employeeId && employeeId !== 'all' ? `?employeeId=${employeeId}` : '';
      const data = await apiCall<RawWorkingHourRecord[]>(`/schedule/admin/working-hours${query}`, {
        method: 'PUT',
        body: JSON.stringify({
          items: items.map(toRawWorkingHourUpdate),
        }),
      });

      invalidateAfterScheduleChange();

      return data.map(toWorkingHourRecord);
    },

    getDaySummary: async (date: string, options?: ApiCacheOptions & { employeeId?: string }) => {
      const params = new URLSearchParams({ date });
      if (options?.employeeId && options.employeeId !== 'all') {
        params.set('employeeId', options.employeeId);
      }

      const data = await cachedApiCall<RawScheduleDaySummaryRecord>(
        cacheKeys.scheduleDaySummary(date, options?.employeeId),
        `/schedule/admin/day-summary?${params.toString()}`,
        {},
        {
          ttlMs: SHORT_CACHE_TTL_MS,
          forceRefresh: options?.forceRefresh,
        },
      );

      return toScheduleDaySummaryRecord(data);
    },

    blocks: {
      list: async (options?: ApiCacheOptions & { includeInactive?: boolean; employeeId?: string }) => {
        const includeInactive = options?.includeInactive ?? true;
        const params = new URLSearchParams({ include_inactive: String(includeInactive) });
        if (options?.employeeId && options.employeeId !== 'all') {
          params.set('employeeId', options.employeeId);
        }

        const data = await cachedApiCall<RawScheduleBlockRecord[]>(
          cacheKeys.scheduleBlocks(options?.employeeId, includeInactive),
          `/schedule/admin/blocks?${params.toString()}`,
          {},
          {
            ttlMs: SHORT_CACHE_TTL_MS,
            forceRefresh: options?.forceRefresh,
          },
        );

        return data.map(toScheduleBlockRecord);
      },

      create: async (item: ScheduleBlockInput) => {
        const data = await apiCall<RawScheduleBlockRecord>('/schedule/admin/blocks', {
          method: 'POST',
          body: JSON.stringify(toRawScheduleBlockInput(item)),
        });

        invalidateAfterScheduleChange();

        return toScheduleBlockRecord(data);
      },

      update: async (id: string, item: ScheduleBlockUpdate) => {
        const data = await apiCall<RawScheduleBlockRecord>(`/schedule/admin/blocks/${id}`, {
          method: 'PUT',
          body: JSON.stringify(toRawScheduleBlockUpdate(item)),
        });

        invalidateAfterScheduleChange();

        return toScheduleBlockRecord(data);
      },

      delete: async (id: string) => {
        const data = await apiCall(`/schedule/admin/blocks/${id}`, {
          method: 'DELETE',
        });

        invalidateAfterScheduleChange();

        return data;
      },
    },
  },
};

// ============================================
// NOTIFICAÇÕES ADMIN
// ============================================

