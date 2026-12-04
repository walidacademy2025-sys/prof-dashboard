import { createContext, useContext, useState, useCallback } from 'react';
import { Snackbar, Alert } from '@mui/material';
import { api, clearStats } from './api';
import { clearMyCourses } from './myCourses';
const C = createContext();
export const ModeCtx = createContext({});
const readStoredProfile = () => {
  try { const raw = localStorage.getItem('profile'); return raw ? JSON.parse(raw) : null; } catch { return null; }
};
export const useApp = () => useContext(C);
export function AppProvider({ children }) {
  const [token, setTok] = useState(localStorage.getItem('token'));
  const [profile, setProfile] = useState(readStoredProfile);
  const [toast, setToast] = useState(null);
  const saveProfile = p => {
    if (!p) return;
    const merged = { ...readStoredProfile(), ...p };   // on fusionne : un profil partiel n'efface pas l'existant
    localStorage.setItem('profile', JSON.stringify(merged)); setProfile(merged);
  };
  const login = (t, p) => { localStorage.setItem('token', t); setTok(t); saveProfile(p); };
  // Pas d'endpoint logout dans la collection Postman : on tente l'appel, puis on nettoie la session dans tous les cas.
  const logout = async () => {
    try { await api.post('/auth/logout', {}); } catch { /* ignoré */ }
    localStorage.removeItem('token'); localStorage.removeItem('profile');
    // IMPORTANT : on vide les caches, sinon le prochain compte verrait les données du précédent
    clearStats(); clearMyCourses();
    setTok(null); setProfile(null);
  };
  const notify = useCallback((msg, severity = 'success') => setToast({ msg, severity }), []);
  return (
    <C.Provider value={{ token, profile, login, logout, notify, saveProfile }}>
      {children}
      <Snackbar open={!!toast} autoHideDuration={3500} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={toast?.severity || 'success'} variant="filled">{toast?.msg}</Alert>
      </Snackbar>
    </C.Provider>
  );
}