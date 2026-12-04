import { useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Chip,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TextField,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import { api, errMsg, DEVICE } from '../api';
import { useApp } from '../ctx';

const fmtDate = iso => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = value => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

export default function Security() {
  const { profile, notify } = useApp();
  const [changeDialogOpen, setChangeDialogOpen] = useState(false);
  const [changeForm, setChangeForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [changeBusy, setChangeBusy] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetStep, setResetStep] = useState('request');
  const [otpCode, setOtpCode] = useState('');
  const [resetForm, setResetForm] = useState({ password: '', confirmPassword: '' });
  const [resetBusy, setResetBusy] = useState(false);
  const apiDevices = Array.isArray(profile?.devices) ? profile.devices : [];
  // Si le backend ne renvoie aucun appareil, on montre au moins la session actuelle (ce navigateur).
  const devices = apiDevices.length ? apiDevices : [{ id: 'current', platform: DEVICE.platform, model: DEVICE.model, appVersion: DEVICE.appVersion, lastLoginAt: new Date().toISOString() }];

  const handleChangePassword = async event => {
    event.preventDefault();
    if (!changeForm.oldPassword || !changeForm.newPassword) {
      notify('أدخل كلمة المرور الحالية والجديدة', 'error');
      return;
    }
    if (changeForm.newPassword.length < 8) {
      notify('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل', 'error');
      return;
    }
    if (changeForm.newPassword !== changeForm.confirmPassword) {
      notify('تأكيد كلمة المرور غير مطابق', 'error');
      return;
    }

    try {
      setChangeBusy(true);
      await api.post('/auth/reset-password-auth', {
        oldPassword: changeForm.oldPassword,
        newPassword: changeForm.newPassword,
      });
      notify('تم تغيير كلمة المرور بنجاح', 'success');
      setChangeDialogOpen(false);
      setChangeForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      notify(errMsg(error), 'error');
    } finally {
      setChangeBusy(false);
    }
  };

  const sendResetOtp = async () => {
    if (!profile?.email) {
      notify('لا يوجد بريد إلكتروني مرتبط بالحساب', 'error');
      return;
    }
    try {
      setResetBusy(true);
      await api.post('/auth/send-otp', { email: profile.email, purpose: 'reset_password' });
      setResetStep('verify');
      notify('تم إرسال رمز التحقق إلى بريدك الإلكتروني', 'success');
    } catch (error) {
      notify(errMsg(error), 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetSubmit = async event => {
    event.preventDefault();
    if (resetStep === 'request') {
      await sendResetOtp();
      return;
    }

    if (resetStep === 'verify') {
      if (!otpCode.trim()) {
        notify('أدخل رمز التحقق', 'error');
        return;
      }
      try {
        setResetBusy(true);
        await api.post('/auth/verify-otp', {
          email: profile.email,
          code: otpCode.trim(),
          purpose: 'reset_password',
        });
        setResetStep('password');
        notify('تم التحقق من الرمز، أدخل كلمة المرور الجديدة', 'success');
      } catch (error) {
        notify(errMsg(error), 'error');
      } finally {
        setResetBusy(false);
      }
      return;
    }

    if (resetForm.password.length < 8) {
      notify('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل', 'error');
      return;
    }
    if (resetForm.password !== resetForm.confirmPassword) {
      notify('تأكيد كلمة المرور غير مطابق', 'error');
      return;
    }

    const email = profile?.email || localStorage.getItem('email') || '';
    if (!email) {
      notify('لا يوجد بريد إلكتروني مرتبط بالحساب', 'error');
      return;
    }

    try {
      setResetBusy(true);
      await api.post('/auth/reset-password', {
        email,
        password: resetForm.password,
      }, {
        headers: { Authorization: null },
      });
      notify('تمت إعادة تعيين كلمة المرور بنجاح', 'success');
      closeResetDialog();
    } catch (error) {
      notify(errMsg(error), 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const closeResetDialog = () => {
    setResetDialogOpen(false);
    setResetStep('request');
    setOtpCode('');
    setResetForm({ password: '', confirmPassword: '' });
  };

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Paper sx={{ p: 2.5, display: 'grid', gap: 2 }}>
        <Box>
          <Typography sx={{ fontSize: 20, fontWeight: 800, mb: 0.5 }}>كلمة المرور</Typography>
          <Typography color="text.secondary">إدارة كلمة مرور حسابك وخيارات استعادتها.</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button variant="contained" startIcon={<i className="fa-solid fa-lock" aria-hidden="true" />} onClick={() => setChangeDialogOpen(true)}>
            تغيير كلمة المرور
          </Button>
          <Button variant="text" onClick={() => setResetDialogOpen(true)}>
            نسيت كلمة المرور؟ إعادة التعيين برمز تحقق
          </Button>
        </Box>
      </Paper>

      <Paper sx={{ overflow: 'auto' }}>
        <Box sx={{ p: 2.5, pb: 1 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 18 }}>الأجهزة</Typography>
        </Box>
        <Table>
          <TableHead>
            <TableRow>{['النظام', 'الطراز', 'الإصدار', 'آخر دخول'].map(title => <TableCell key={title}>{title}</TableCell>)}</TableRow>
          </TableHead>
          <TableBody>
            {devices.map(device => (
              <TableRow key={device.id} sx={{ '& td': { borderBottom: 1, borderColor: 'divider', py: 1.5 } }}>
                <TableCell sx={{ fontWeight: 700, color: 'primary.dark' }}>{device.platform || '—'}</TableCell>
                <TableCell>{device.model || '—'}</TableCell>
                <TableCell>{device.appVersion || '—'}</TableCell>
                <TableCell>{fmtDate(device.lastLoginAt)}</TableCell>
              </TableRow>
            ))}
            {!devices.length && <TableRow><TableCell colSpan={4} align="center">لا توجد أجهزة.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={changeDialogOpen} onClose={() => !changeBusy && setChangeDialogOpen(false)} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={handleChangePassword}>
          <DialogTitle>تغيير كلمة المرور</DialogTitle>
          <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
            <TextField autoFocus type="password" label="كلمة المرور الحالية" value={changeForm.oldPassword} onChange={event => setChangeForm({ ...changeForm, oldPassword: event.target.value })} fullWidth />
            <TextField type="password" label="كلمة المرور الجديدة" value={changeForm.newPassword} onChange={event => setChangeForm({ ...changeForm, newPassword: event.target.value })} fullWidth />
            <TextField type="password" label="تأكيد كلمة المرور الجديدة" value={changeForm.confirmPassword} onChange={event => setChangeForm({ ...changeForm, confirmPassword: event.target.value })} fullWidth />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setChangeDialogOpen(false)} disabled={changeBusy}>إلغاء</Button>
            <Button type="submit" variant="contained" disabled={changeBusy}>{changeBusy ? 'جارٍ التغيير...' : 'تغيير كلمة المرور'}</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={resetDialogOpen} onClose={() => !resetBusy && closeResetDialog()} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={handleResetSubmit}>
          <DialogTitle>إعادة تعيين كلمة المرور</DialogTitle>
          <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
            <Typography color="text.secondary">سيتم إرسال رمز التحقق إلى {profile?.email || 'بريدك الإلكتروني'}.</Typography>
            {resetStep === 'verify' && (
              <TextField autoFocus label="رمز التحقق" value={otpCode} onChange={event => setOtpCode(event.target.value)} inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code' }} fullWidth />
            )}
            {resetStep === 'password' && <>
              <TextField autoFocus type="password" label="كلمة المرور الجديدة" value={resetForm.password} onChange={event => setResetForm({ ...resetForm, password: event.target.value })} fullWidth />
              <TextField type="password" label="تأكيد كلمة المرور الجديدة" value={resetForm.confirmPassword} onChange={event => setResetForm({ ...resetForm, confirmPassword: event.target.value })} fullWidth />
            </>}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap' }}>
            {resetStep === 'verify' && <Button type="button" onClick={sendResetOtp} disabled={resetBusy}>إعادة إرسال الرمز</Button>}
            <Button onClick={closeResetDialog} disabled={resetBusy}>إلغاء</Button>
            <Button type="submit" variant="contained" disabled={resetBusy}>
              {resetBusy ? 'يرجى الانتظار...' : resetStep === 'request' ? 'إرسال رمز التحقق' : resetStep === 'verify' ? 'تحقق من الرمز' : 'حفظ كلمة المرور'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}