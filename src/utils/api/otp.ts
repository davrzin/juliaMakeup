import type {
  OtpSendResponse,
  OtpVerifyResponse,
} from './core';
import {
  apiCall,
} from './core';

export const otp = {
  send: async (email: string): Promise<OtpSendResponse> => {
    return apiCall<OtpSendResponse>('/otp/send', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  verify: async (email: string, code: string): Promise<OtpVerifyResponse> => {
    return apiCall<OtpVerifyResponse>('/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
  },
};

// ============================================
// SERVIÇOS
// ============================================

