import { useEffect, useMemo, useReducer } from 'react';
import { api, unwrap, errMsg } from './api';

// GET /courses/me → [{ filierId, modules: [{ moduleId, courses }] }]  →  liste plate de cours (avec matier_id)
export const flattenCourses = data => {
  const out = [];
  (Array.isArray(data) ? data : []).forEach(f => (f.modules || []).forEach(m => (m.courses || []).forEach(c =>
    out.push({ ...c, matier_id: c.matier_id ?? m.moduleId, filierId: f.filierId }))));
  return out;
};

// ---------------------------------------------------------------------------
// Cache partagé : Courses, Live, Packs (formulaire + détails) et CourseDetails utilisent
// la MÊME donnée. Les pages s'affichent instantanément avec le cache, puis se rafraîchissent
// en arrière-plan (stale-while-revalidate) si la donnée a plus de 30 s.
// ---------------------------------------------------------------------------
const STALE_MS = 30_000;
const store = { data: null, err: null, at: 0, promise: null };
const listeners = new Set();
const emit = () => listeners.forEach(fn => fn());

export function loadMyCourses(force = false) {
  if (store.promise) return store.promise;
  if (store.data && !force) return Promise.resolve(store.data);
  store.promise = api.get('/courses/me')
    .then(r => { const l = unwrap(r); store.data = Array.isArray(l) ? l : []; store.err = null; store.at = Date.now(); })
    .catch(e => { store.err = errMsg(e); })
    .then(() => { store.promise = null; emit(); return store.data; });
  return store.promise;
}
export function clearMyCourses() { store.data = null; store.err = null; store.at = 0; store.promise = null; }

// Données brutes groupées (filière → modules → cours) : utilisé par la page Courses.
export function useMyCoursesData() {
  const [, rerender] = useReducer(x => x + 1, 0);
  useEffect(() => {
    listeners.add(rerender);
    if (!store.data || Date.now() - store.at > STALE_MS) loadMyCourses(true);
    return () => { listeners.delete(rerender); };
  }, []);
  return { data: store.data, err: store.data ? null : store.err, reload: () => loadMyCourses(true) };
}

// Liste plate de cours : utilisé par Live et Packs.
export function useMyCourses() {
  const { data, err, reload } = useMyCoursesData();
  const courses = useMemo(() => flattenCourses(data), [data]);
  return { courses, loading: data === null && !err, reload };
}