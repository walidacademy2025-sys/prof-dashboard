import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import rtlPlugin from 'stylis-plugin-rtl';
import { prefixer } from 'stylis';
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';
import { AppProvider, ModeCtx, useApp } from './ctx';
import Layout from './Layout';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Packs from './pages/Packs';
import Live from './pages/Live';
import Home from './pages/Home';
import Courses from './pages/Courses';
import CourseDetails from './pages/Coursedetails';
import Profile from './pages/profile';
import Security from './pages/security';

const cache = createCache({ key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin] });
const TK = {
  light: { bg: '#F4F4FA', paper: '#fff', ink: '#0F1B24', muted: '#64748B', line: '#E6E4F0', field: '#fff', fline: '#D9D7E6', p: '#8B69F5', pd: '#6B47E0', pl: '#F5F2FF', red: '#D64545' },
  dark: { bg: '#13111E', paper: '#1C1929', ink: '#F1EFFA', muted: '#A5A1BC', line: '#2E2A42', field: '#221F33', fline: '#3A3654', p: '#9B7CFF', pd: '#B9A5FF', pl: '#282243', red: '#F87171' },
};
const Guard = () => (useApp().token ? <Outlet /> : <Navigate to="/login" replace />);
const GuestGuard = () => (useApp().token ? <Navigate to="/" replace /> : <Outlet />);

function Root() {
  const [mode, setMode] = useState(localStorage.getItem('mode') || 'light');
  const toggle = () => setMode(m => { const n = m === 'light' ? 'dark' : 'light'; localStorage.setItem('mode', n); return n; });
  const theme = useMemo(() => {
    const T = TK[mode]; return createTheme({
      direction: 'rtl', shape: { borderRadius: 12 }, typography: { fontFamily: "'Cairo',system-ui,sans-serif" },
      palette: {
        mode, primary: { main: T.p, dark: T.pd, light: T.pl, contrastText: '#fff' }, error: { main: T.red }, divider: T.line,
        background: { default: T.bg, paper: T.paper }, text: { primary: T.ink, secondary: T.muted }
      },
      components: {
        MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none', border: `1px solid ${T.line}`, borderRadius: 20 } } },
        MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { textTransform: 'none', fontWeight: 600, borderRadius: 12, minHeight: 44 }, containedPrimary: { boxShadow: '0 6px 14px rgba(139,105,245,.3)' } } },
        MuiOutlinedInput: { styleOverrides: { root: { background: T.field, borderRadius: 12, '& fieldset': { borderColor: T.fline } }, input: { padding: '13px 14px' } } },
        MuiDialog: { styleOverrides: { paper: { borderRadius: 24 } } },
        MuiTableCell: { styleOverrides: { head: { color: T.muted, fontWeight: 600 } } },
      }
    });
  }, [mode]);
  return (
    <CacheProvider value={cache}><ModeCtx.Provider value={{ mode, toggle }}>
      <ThemeProvider theme={theme}><CssBaseline />
        <AppProvider><BrowserRouter><Routes>
          <Route element={<GuestGuard />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>
          <Route element={<Guard />}><Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="courses" element={<Courses />} />
            <Route path="courses/:id" element={<CourseDetails />} />
            <Route path="packs" element={<Packs />} />
            <Route path="live" element={<Live />} />
            <Route path="profile" element={<Profile />} />
            <Route path="security" element={<Security />} />
          </Route></Route>
          <Route path="*" element={<Navigate to="/" />} />
        </Routes></BrowserRouter></AppProvider>
      </ThemeProvider>
    </ModeCtx.Provider></CacheProvider>
  );
}
createRoot(document.getElementById('root')).render(<Root />);