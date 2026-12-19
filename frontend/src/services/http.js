import axios from 'axios';
import { clearToken, emitUnauthorized, getToken } from './auth.js';
import { requestFinished, requestStarted } from '../lib/activity.js';
import { ApiError } from './errors.js';

// Sesuai api-contract.md: 15 detik untuk request biasa, 30 detik untuk /health (cold start Render).
export const TIMEOUT_MS = 15000;
export const WAKE_TIMEOUT_MS = 30000;

function toApiError(error) {
  const { response, code } = error;
  if (!response) return new ApiError(code === 'ECONNABORTED' || code === 'ETIMEDOUT' ? 'TIMEOUT' : 'NETWORK');
  const { status, data } = response;
  const errorCode = data?.error_code;
  const message = data?.message;
  if ([502, 503, 504].includes(status) || errorCode === 'SERVER_TIMEOUT') return new ApiError('TIMEOUT');
  if (status === 401) return new ApiError('UNAUTHORIZED', { message });
  if (status === 409 && errorCode === 'INSUFFICIENT_STOCK') {
    return new ApiError('INSUFFICIENT_STOCK', { details: data.data?.insufficient_items ?? [] });
  }
  if (status === 429) return new ApiError('TOO_MANY_ATTEMPTS', { message });
  if (status === 404) return new ApiError('NOT_FOUND', { message });
  if (status === 400) return new ApiError('VALIDATION', { message, details: data?.errors });
  return new ApiError('SERVER', { message });
}

export function createHttp(baseURL) {
  const http = axios.create({ baseURL, timeout: TIMEOUT_MS });
  http.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    requestStarted();
    return config;
  });
  http.interceptors.response.use(
    (response) => {
      requestFinished();
      return response;
    },
    (error) => {
      requestFinished();
      const apiError = toApiError(error);
      // Sesi habis di tengah pemakaian: kembali ke login. Login yang salah tidak termasuk.
      if (apiError.code === 'UNAUTHORIZED' && !String(error.config?.url).includes('/auth/login')) {
        clearToken();
        emitUnauthorized();
      }
      return Promise.reject(apiError);
    },
  );
  return http;
}
