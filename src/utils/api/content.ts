import type {
  ApiCacheOptions,
  ClientTestimonialInput,
  PortfolioInput,
  RawPortfolioRecord,
  RawSiteSettingsRecord,
  RawTestimonialRecord,
  SiteSettingsRecord,
  TestimonialInput,
  UploadImageResponse,
} from './core';
import {
  API_BASE,
  apiCall,
  cacheKeys,
  cachedApiCall,
  clearStoredAdminSession,
  formatApiErrorMessage,
  invalidateAfterBookingChange,
  invalidateAfterNotificationChange,
  invalidateAfterPortfolioChange,
  invalidateAfterSiteSettingsChange,
  invalidateAfterTestimonialChange,
  parseResponse,
  toPortfolioRecord,
  toSiteSettingsRecord,
  toTestimonialRecord,
} from './core';

export const content = {
  getTestimonials: async (options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawTestimonialRecord[]>(
      cacheKeys.testimonialsPublic,
      '/testimonials',
      {},
      options,
    );

    return data.map(toTestimonialRecord);
  },

  getPortfolio: async (options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawPortfolioRecord[]>(
      cacheKeys.portfolioPublic,
      '/portfolio',
      {},
      options,
    );

    return data.map(toPortfolioRecord);
  },

  getSiteSettings: async (options?: ApiCacheOptions) => {
    const data = await cachedApiCall<RawSiteSettingsRecord>(
      cacheKeys.siteSettingsPublic,
      '/site-settings/public',
      {},
      options,
    );

    return toSiteSettingsRecord(data);
  },

  testimonials: {
    submitClient: async (testimonial: ClientTestimonialInput) => {
      const data = await apiCall<RawTestimonialRecord>('/testimonials/client', {
        method: 'POST',
        body: JSON.stringify({
          client_id: Number(testimonial.clientId),
          booking_id: Number(testimonial.bookingId),
          rating: Number(testimonial.rating),
          comment: testimonial.comment,
        }),
      });

      invalidateAfterBookingChange();
      invalidateAfterTestimonialChange();
      invalidateAfterNotificationChange();

      return toTestimonialRecord(data);
    },
  },

  admin: {
    uploadImage: async (file: File): Promise<UploadImageResponse> => {
      const token = localStorage.getItem('adminToken');
      const formData = new FormData();

      formData.append('file', file);

      const headers = new Headers();

      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const response = await fetch(`${API_BASE}/uploads/admin`, {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await parseResponse<UploadImageResponse>(response);

      if (!response.ok) {
        if (response.status === 401 && token) {
          clearStoredAdminSession({ notify: true });
        }

        throw new Error(formatApiErrorMessage(data));
      }

      return data as UploadImageResponse;
    },

    getSiteSettings: async (options?: ApiCacheOptions) => {
      const data = await cachedApiCall<RawSiteSettingsRecord>(
        cacheKeys.siteSettingsAdmin,
        '/site-settings/admin',
        {},
        options,
      );

      return toSiteSettingsRecord(data);
    },

    updateSiteSettings: async (updates: SiteSettingsRecord) => {
      const data = await apiCall<RawSiteSettingsRecord>('/site-settings/admin', {
        method: 'PUT',
        body: JSON.stringify({
          heroImageUrl: updates.heroImageUrl || null,
          heroImagePositionX: updates.heroImagePositionX ?? 60,
          heroImagePositionY: updates.heroImagePositionY ?? 50,
        }),
      });

      invalidateAfterSiteSettingsChange();

      return toSiteSettingsRecord(data);
    },

    portfolio: {
      list: async (options?: ApiCacheOptions) => {
        const data = await cachedApiCall<RawPortfolioRecord[]>(
          cacheKeys.portfolioAdmin,
          '/portfolio/admin',
          {},
          options,
        );

        return data.map(toPortfolioRecord);
      },

      create: async (item: PortfolioInput) => {
        const data = await apiCall('/portfolio/admin', {
          method: 'POST',
          body: JSON.stringify(item),
        });

        invalidateAfterPortfolioChange();

        return data;
      },

      update: async (id: string, item: PortfolioInput) => {
        const data = await apiCall(`/portfolio/admin/${id}`, {
          method: 'PUT',
          body: JSON.stringify(item),
        });

        invalidateAfterPortfolioChange();

        return data;
      },

      delete: async (id: string) => {
        const data = await apiCall(`/portfolio/admin/${id}`, {
          method: 'DELETE',
        });

        invalidateAfterPortfolioChange();

        return data;
      },
    },

    testimonials: {
      submitClient: async (testimonial: ClientTestimonialInput) => {
        const data = await apiCall<RawTestimonialRecord>('/testimonials/client', {
          method: 'POST',
          body: JSON.stringify({
            client_id: Number(testimonial.clientId),
            booking_id: Number(testimonial.bookingId),
            rating: Number(testimonial.rating),
            comment: testimonial.comment,
          }),
        });

        invalidateAfterBookingChange();
        invalidateAfterTestimonialChange();
        invalidateAfterNotificationChange();

        return toTestimonialRecord(data);
      },

      list: async (options?: ApiCacheOptions) => {
        const data = await cachedApiCall<RawTestimonialRecord[]>(
          cacheKeys.testimonialsAdmin,
          '/testimonials/admin',
          {},
          options,
        );

        return data.map(toTestimonialRecord);
      },

      create: async (testimonial: TestimonialInput) => {
        const data = await apiCall('/testimonials/admin', {
          method: 'POST',
          body: JSON.stringify(testimonial),
        });

        invalidateAfterTestimonialChange();

        return data;
      },

      update: async (id: string, testimonial: TestimonialInput) => {
        const data = await apiCall(`/testimonials/admin/${id}`, {
          method: 'PUT',
          body: JSON.stringify(testimonial),
        });

        invalidateAfterTestimonialChange();

        return data;
      },

      delete: async (id: string) => {
        const data = await apiCall(`/testimonials/admin/${id}`, {
          method: 'DELETE',
        });

        invalidateAfterTestimonialChange();

        return data;
      },
    },
  },
};