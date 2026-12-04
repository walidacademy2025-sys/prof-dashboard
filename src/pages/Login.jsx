import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Paper, Button, Typography } from '@mui/material';
import { MailOutline, LockOutlined, ArrowBack } from '@mui/icons-material';
import { api, errMsg, DEVICE } from '../api';
import { useApp } from '../ctx';
import { AuthShell, Fld } from '../ui';
export default function Login() {
  const { login, notify } = useApp(); const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' }); const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    try {
      // POST /auth/login/ — { email, password, type: "teacher", device }
      const { data } = await api.post('/auth/login/', { ...f, type: 'teacher', device: DEVICE });
      const payload = data?.data ?? data ?? {};
      const t = payload.token ?? data?.token ?? null;
      const profile = payload.profile ?? payload.user ?? null;
      if (!t) throw new Error('No token in response');
      login(t, profile);
      nav('/');
    } catch (err) { notify(errMsg(err), 'error'); } finally { setBusy(false); }
  };
  return (
    <AuthShell>
      <Paper component="form" onSubmit={submit} sx={{ p: { xs: 3, sm: 5 }, width: '100%', maxWidth: 530, borderRadius: 3, display: 'grid', gap: 2.5, boxShadow: '0 12px 32px rgba(51,38,115,.08)' }}>
        <div><Typography variant="h4" fontWeight={700}>مرحبًا بعودتك</Typography><Typography color="text.secondary">سجّل الدخول لإدارة دوراتك.</Typography></div>
        <Fld label="البريد الإلكتروني" icon={<MailOutline />} type="email" placeholder="name@example.com" required value={f.email} onChange={set('email')} />
        <Fld label="كلمة المرور" icon={<LockOutlined />} type="password" placeholder="أدخل كلمة المرور" required value={f.password} onChange={set('password')} />
        <Button type="submit" variant="contained" size="large" disabled={busy} endIcon={<ArrowBack />} sx={{ height: 52 }}>{busy ? '...' : 'تسجيل الدخول'}</Button>
        <Typography variant="body2" align="center">ليس لديك حساب؟ <Link to="/signup">أنشئ حسابًا</Link></Typography>
      </Paper>
    </AuthShell>
  );
}
