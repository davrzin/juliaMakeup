import type {
  ApiCacheOptions,
  RawEmployeeRecord,
  RawServiceRecord,
  ServiceInput,
} from './core';
import {
  apiCall,
  cacheKeys,
  cachedApiCall,
  invalidateAfterServiceChange,
  toEmployeeRecord,
  toServiceRecord,
} from './core';

export const services = {
  list: async (options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawServiceRecord[]>(
      cacheKeys.servicesPublic,
      '/services',
      {},
      options,
    );

    return data.map(toServiceRecord);
  },

  getEmployees: async (serviceId: string, options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawEmployeeRecord[]>(
      cacheKeys.serviceEmployees(serviceId),
      `/services/${serviceId}/employees`,
      {},
      options,
    );

    return data.map(toEmployeeRecord);
  },

  admin: {
    list: async (options?: ApiCacheOptions) => {
      const data = await cachedApiCall<RawServiceRecord[]>(
        cacheKeys.servicesAdmin,
        '/services/admin',
        {},
        options,
      );

      return data.map(toServiceRecord);
    },

    create: async (service: ServiceInput) => {
      const data = await apiCall<RawServiceRecord>('/services/admin', {
        method: 'POST',
        body: JSON.stringify({
        name: service.name,
        description: service.description,
        duration: service.duration,
        price: service.price,
        image: service.image || null,
        active: service.active,
        employee_ids: (service.employeeIds ?? []).map(Number),
      }),
      });

      invalidateAfterServiceChange();

      return toServiceRecord(data);
    },

    update: async (id: string, updates: Partial<ServiceInput>) => {
      const data = await apiCall<RawServiceRecord>(`/services/admin/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
        name: updates.name,
        description: updates.description,
        duration: updates.duration,
        price: updates.price,
        image: updates.image,
        active: updates.active,
        employee_ids: updates.employeeIds?.map(Number),
      }),
      });

      invalidateAfterServiceChange();

      return toServiceRecord(data);
    },

    delete: async (id: string) => {
      const data = await apiCall(`/services/admin/${id}`, {
        method: 'DELETE',
      });

      invalidateAfterServiceChange();

      return data;
    },
  },
};

// ============================================
// CLIENTES
// ============================================

