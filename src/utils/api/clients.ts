import type {
  ApiCacheOptions,
  ClientInput,
  ClientUpdateInput,
  RawClientRecord,
} from './core';
import {
  SHORT_CACHE_TTL_MS,
  apiCall,
  cacheKeys,
  cachedApiCall,
  invalidateAfterClientChange,
  invalidateAfterNotificationChange,
  toClientRecord,
} from './core';

export const clients = {
  list: async (options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawClientRecord[]>(
      cacheKeys.clientsList,
      '/clients',
      {},
      options,
    );

    return data.map(toClientRecord);
  },

  get: async (id: string, options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawClientRecord>(
      cacheKeys.clientDetail(id),
      `/clients/${id}`,
      {},
      {
        ttlMs: SHORT_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh,
      },
    );

    return toClientRecord(data);
  },

  create: async (client: ClientInput) => {
    const data = await apiCall<RawClientRecord>('/clients', {
      method: 'POST',
      body: JSON.stringify({
        name: client.name,
        phone: client.phone,
        phone_verified: client.phoneVerified ?? false,
        email: client.email,
        email_verified: client.emailVerified ?? false,
        birth_date: client.birthDate || null,
        cpf: client.cpf || null,
        street: client.street || null,
        notes: client.notes || null,
      }),
    });

    invalidateAfterClientChange();

    return toClientRecord(data);
  },

  update: async (id: string, client: ClientUpdateInput) => {
    const data = await apiCall<RawClientRecord>(`/clients/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: client.name,
        email: client.email || null,
        birth_date: client.birthDate || null,
        cpf: client.cpf || null,
        street: client.street || null,
        notes: client.notes || null,
      }),
    });

    invalidateAfterClientChange();

    return toClientRecord(data);
  },

  updatePhoneVerified: async (id: string, phoneVerified: boolean) => {
    const data = await apiCall<RawClientRecord>(`/clients/${id}/phone-verified`, {
      method: 'PUT',
      body: JSON.stringify({
        phone_verified: phoneVerified,
      }),
    });

    invalidateAfterClientChange();

    return toClientRecord(data);
  },

  requestPhoneChange: async (id: string, pendingPhone: string) => {
    const data = await apiCall<RawClientRecord>(`/clients/${id}/phone-change-request`, {
      method: 'POST',
      body: JSON.stringify({
        pending_phone: pendingPhone,
      }),
    });

    invalidateAfterClientChange();
    invalidateAfterNotificationChange();

    return toClientRecord(data);
  },

  approvePhoneChange: async (id: string) => {
    const data = await apiCall<RawClientRecord>(`/clients/${id}/phone-change/approve`, {
      method: 'PUT',
    });

    invalidateAfterClientChange();

    return toClientRecord(data);
  },

  rejectPhoneChange: async (id: string) => {
    const data = await apiCall<RawClientRecord>(`/clients/${id}/phone-change/reject`, {
      method: 'PUT',
    });

    invalidateAfterClientChange();

    return toClientRecord(data);
  },
};

// ============================================
// AGENDAMENTOS
// ============================================

