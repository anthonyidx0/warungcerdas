import { ApiError } from './errors.js';
import { WAKE_TIMEOUT_MS } from './http.js';

export const createApiAuthService = (http) => ({
  async login(username, password) {
    const { data } = await http.post('/auth/login', { username, password });
    if (!data?.data?.token) throw new ApiError('SERVER');
    return data.data; // { token, user }
  },
  async me() {
    const { data } = await http.get('/auth/me');
    return data.data;
  },
  // Membangunkan server Render yang tertidur (cold start).
  async wake() {
    await http.get('/health', { timeout: WAKE_TIMEOUT_MS });
  },
});
