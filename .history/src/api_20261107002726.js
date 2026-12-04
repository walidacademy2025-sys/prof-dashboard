import axios from 'axios';
const BASE = (import.meta.env.VITE_API_URL || 'https://walid-academy.com').replace(/\/$/, '');
export const api = axios.create({ baseURL: BASE });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
api.interceptors.response.use(r => r, e => {
  if (e.response?.status === 401 && !e.config.url.includes('/auth/')) {
    localStorage.removeItem('token');
    localStorage.removeItem('profile');
    const publicPaths = ['/login', '/signup'];
    if (!publicPaths.includes(location.pathname)) location.href = '/login';
  }
  return Promise.reject(e);
});
export const unwrap = r => r.data?.data ?? r.data?.items ?? r.data;
export const errMsg = e => { const m = e.response?.data?.message; return Array.isArray(m) ? m.join(', ') : m || e.message; };
export const DEVICE = { deviceId: 'teacher-web-dashboard', platform: 'web', model: navigator.userAgent.slice(0, 40), appVersion: '1.0.0' };
export const mediaUrl = src => {
  const image = typeof src === 'string' ? src.trim() : '';
  if (!image) return undefined;
  if (/^(data:|blob:|https?:)/i.test(image)) return image;
  return `${BASE}/${image.replace(/^\//, '')}`;
};
