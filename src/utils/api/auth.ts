import type {
  AdminLoginStartResponse,
  AdminUser,
  LoginResponse,
  RawAdminSessionRecord,
} from './core';
import {
  API_BASE,
  apiCall,
  clearStoredAdminSession,
  hasAccessToken,
  saveAdminSession,
  toAdminSessionRecord,
} from './core';

export const auth = {
  login: async (email: string, password: string): Promise<LoginResponse | AdminLoginStartResponse> => {
    clearStoredAdminSession();

    const data = await apiCall<LoginResponse | AdminLoginStartResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (hasAccessToken(data)) {
      await saveAdminSession(data.access_token);
    }

    return data;
  },

  verifyLoginOtp: async (email: string, password: string | null | undefined, code: string): Promise<LoginResponse> => {
    clearStoredAdminSession();

    const data = await apiCall<LoginResponse>('/auth/login/verify', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password: password || undefined,
        code,
      }),
    });

    if (!data.access_token) {
      throw new Error('Token de acesso não retornado pelo servidor.');
    }

    await saveAdminSession(data.access_token);

    return data;
  },

  logout: () => {
    const token = localStorage.getItem('adminToken');

    if (token) {
      void fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => undefined);
    }

    clearStoredAdminSession();
  },

  isAuthenticated: () => {
    return !!localStorage.getItem('adminToken');
  },

  getSessions: async () => {
    const data = await apiCall<RawAdminSessionRecord[]>('/auth/admin/sessions');

    return data.map(toAdminSessionRecord);
  },

  revokeSession: async (id: string) => {
    const data = await apiCall(`/auth/admin/sessions/${id}`, {
      method: 'DELETE',
    });

    return data;
  },

  getUser: (): AdminUser | null => {
    const user = localStorage.getItem('adminUser');
    return user ? JSON.parse(user) : null;
  },
};

