import axios from 'axios';
const BASE = (import.meta.env.VITE_API_URL || 'https://walid-academy.com').replace(/\/$/, '');
export const api = axios.create({ baseURL: BASE });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
api.interceptors.response.use(r => r, e => {
  const url = e.config?.url || '';
  if (e.response?.status === 401 && !url.includes('/auth/')) {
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

// Aplatit la réponse de GET /auth/profile : les valeurs de premier niveau gagnent, puis on complète
// avec les objets imbriqués (data, user, teacher, profile…). Les tableaux (devices, matieres) sont conservés.
export const pickProfile = res => {
  const raw = res?.data ?? res;
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  const absorb = (o, depth) => {
    const nested = [];
    Object.entries(o).forEach(([k, v]) => {
      if (v && typeof v === 'object' && !Array.isArray(v)) nested.push([k, v]);
      else if (!(k in out)) out[k] = v;
    });
    if (depth < 3) nested.forEach(([, v]) => absorb(v, depth + 1));
  };
  absorb(raw, 0);
  return out.email || out.name || out.phone ? out : null;
};

// Matières autorisées du prof : première liste d'objets contenant "matier" dans la réponse de GET /teachers/statistique.
export const findMatieres = data => {
  const seek = (o, d = 0) => {
    if (!o || typeof o !== 'object' || d > 3) return null;
    if (Array.isArray(o)) return o.length && o[0] && typeof o[0] === 'object' && 'matier' in o[0] ? o : null;
    for (const v of Object.values(o)) { const r = seek(v, d + 1); if (r) return r; }
    return null;
  };
  return seek(data) || [];
};