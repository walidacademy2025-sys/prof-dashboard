import { useContext, useEffect, useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Box, Typography, IconButton, ListItemButton, Avatar, Button, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { HomeOutlined, Logout, DarkMode, LightMode, School, PersonOutline, SecurityOutlined, MenuBookOutlined } from '@mui/icons-material';
import { useApp, ModeCtx } from './ctx';
import { api, pickProfile, mediaUrl } from './api';
import { BRAND } from './brand';

// Ajouter ici les prochaines pages (cours, packs, live…)
const nav = [['/', 'الرئيسية', <HomeOutlined />], ['/courses', 'الدورات', <MenuBookOutlined />], ['/profile', 'الملف الشخصي', <PersonOutline />], ['/security', 'الأمان', <SecurityOutlined />]];
export default function Layout() {
  const { logout, profile, saveProfile } = useApp(); const { mode, toggle } = useContext(ModeCtx); const { pathname } = useLocation(); const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  // GET /auth/profile à l'ouverture, pour avoir le profil à jour
  useEffect(() => { api.get('/auth/profile').then(r => { console.debug('GET /auth/profile →', r.data); saveProfile(pickProfile(r)); }).catch(() => {}); }, []); // eslint-disable-line
  const doLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };
  const title = nav.find(([to]) => (to === '/' ? pathname === '/' : pathname.startsWith(to)))?.[1] || BRAND;
  const active = to => (to === '/' ? pathname === '/' : pathname.startsWith(to));
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="aside" sx={{ width: 280, flex: 'none', display: { xs: 'none', md: 'flex' }, flexDirection: 'column', gap: 3.5, p: '24px 16px', position: 'sticky', top: 0, height: '100vh', bgcolor: 'background.paper', borderInlineEnd: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 0.5 }}>
          <Box sx={{ width: 40, height: 40, borderRadius: '12px', bgcolor: 'primary.main', color: '#fff', display: 'grid', placeItems: 'center' }}><School /></Box>
          <Typography variant="h5" fontWeight={700} color="primary.dark">{BRAND}</Typography>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          {nav.map(([to, l, i]) => (
            <ListItemButton key={to} component={NavLink} to={to} sx={{ height: 48, gap: 1.5, borderRadius: '12px', fontWeight: active(to) ? 600 : 500, color: active(to) ? 'primary.dark' : 'text.secondary', bgcolor: active(to) ? 'primary.light' : 'transparent' }}>{i}{l}</ListItemButton>))}
        </Box>
        <Button onClick={() => setConfirmLogout(true)} startIcon={<Logout />} color="error" sx={{ mt: 'auto', height: 48, bgcolor: 'rgba(214,69,69,.08)', border: '1px solid rgba(214,69,69,.3)' }}>تسجيل الخروج</Button>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ position: 'sticky', top: 0, zIndex: 5, height: 72, px: { xs: 2, md: 4 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="h6" fontWeight={700}>{title}</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {nav.map(([to, , i]) => <IconButton key={to} component={NavLink} to={to} sx={{ display: { md: 'none' } }}>{i}</IconButton>)}
            <IconButton onClick={() => setConfirmLogout(true)} color="error" sx={{ display: { md: 'none' } }}><Logout /></IconButton>
            <IconButton onClick={toggle}>{mode === 'dark' ? <LightMode /> : <DarkMode />}</IconButton>
            <IconButton onClick={() => navigate('/profile')} sx={{ p: 0 }} aria-label="الملف الشخصي">
              <Avatar src={mediaUrl(profile?.profileImage)} sx={{ bgcolor: 'primary.light', color: 'primary.dark', width: 40, height: 40 }}>
                {(profile?.name || 'أ').charAt(0).toUpperCase()}
              </Avatar>
            </IconButton>
          </Box>
        </Box>
        <Box sx={{ p: { xs: 2, md: 4 } }}><Outlet /></Box>
      </Box>

      <Dialog open={confirmLogout} onClose={() => { if (!loggingOut) setConfirmLogout(false); }} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>تسجيل الخروج</DialogTitle>
        <DialogContent><Typography color="text.secondary">هل أنت متأكد أنك تريد تسجيل الخروج من حسابك؟</Typography></DialogContent>
        <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}>
          <Button disabled={loggingOut} onClick={() => setConfirmLogout(false)} variant="outlined" color="inherit">إلغاء</Button>
          <Button disabled={loggingOut} onClick={doLogout} variant="contained" color="error">{loggingOut ? 'جارٍ تسجيل الخروج...' : 'تسجيل الخروج'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}