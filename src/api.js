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
export const errMsg = e => {
  const d = e.response?.data;
  if (!d) return e.message;
  if (d.errors && typeof d.errors === 'object') {
    const list = Object.values(d.errors).flat().filter(Boolean);
    if (list.length) return list.join(', ');
  }
  const m = d.message || d.error;
  return Array.isArray(m) ? m.join(', ') : m || e.message;
};
export const DEVICE = { deviceId: 'teacher-web-dashboard', platform: 'web', model: navigator.userAgent.slice(0, 40), appVersion: '1.0.0' };
export const mediaUrl = src => {
  const image = typeof src === 'string' ? src.trim() : '';
  if (!image) return undefined;
  if (/^(data:|blob:)/i.test(image)) return image;
  if (/^https?:/i.test(image)) {
    // les images de walid-academy.com sont chargées directement depuis ce domaine, en https
    try {
      const u = new URL(image);
      if (u.hostname.endsWith('walid-academy.com')) { u.protocol = 'https:'; return u.href; }
    } catch { /* ignoré */ }
    return image;
  }
  if (image.startsWith('//')) return 'https:' + image;
  // chemin relatif (ex. "uploads/courses/images/x.png") → servi par le serveur de l'API
  return BASE + '/' + image.replace(/^\//, '');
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

// ---------------------------------------------------------------------------
// Cache partagé de GET /teachers/statistique (utilisé par Home ET par useMatieres)
// → une seule requête au lieu de deux, et réutilisée entre les pages.
// ---------------------------------------------------------------------------
const stats = { res: null, promise: null };
export const peekStats = () => stats.res;
export const clearStats = () => { stats.res = null; stats.promise = null; };
export const fetchStats = (force = false) => {
  if (stats.promise) return stats.promise;
  if (stats.res && !force) return Promise.resolve(stats.res);
  stats.promise = api.get('/teachers/statistique')
    .then(r => { stats.res = r; return r; })
    .finally(() => { stats.promise = null; });
  return stats.promise;
};