import { useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Box, Typography, InputAdornment, IconButton, MenuItem } from '@mui/material';
import { CheckCircleOutline, Visibility, VisibilityOff } from '@mui/icons-material';

export function FormDialog({ title, fields, values, set, onSave, onClose }) {
  return (
    <Dialog open={!!values} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle fontWeight={700}>{title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        {values && fields.map(([k, l, t, opts]) => (
          <Fld key={k} label={l} type={t} select={!!opts} value={values[k] ?? ''} onChange={e => set({ ...values, [k]: e.target.value })}>
            {opts?.map(([v, label]) => <MenuItem key={v} value={v}>{label}</MenuItem>)}
          </Fld>
        ))}
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}><Button variant="outlined" color="inherit" onClick={onClose}>إلغاء</Button><Button variant="contained" onClick={onSave}>حفظ</Button></DialogActions>
    </Dialog>
  );
}
export const Confirm = ({ text, onYes, onClose }) => (
  <Dialog open={!!text} onClose={onClose}>
    <DialogTitle fontWeight={700}>{text}</DialogTitle>
    <DialogActions sx={{ p: 3, gap: 1 }}><Button variant="outlined" color="inherit" onClick={onClose}>إلغاء</Button><Button color="error" variant="contained" onClick={onYes}>تأكيد</Button></DialogActions>
  </Dialog>
);

// Labelled field with optional start icon; password fields get a show/hide eye.
export function Fld({ label, icon, type, sx, ...p }) {
  const [show, setShow] = useState(false); const pw = type === 'password';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, minWidth: 0, ...sx }}>
      <Typography variant="body2" fontWeight={500} color="text.secondary">{label}</Typography>
      <TextField {...p} type={pw && show ? 'text' : type || 'text'} InputProps={{
        startAdornment: icon && <InputAdornment position="start" sx={{ color: 'text.secondary' }}>{icon}</InputAdornment>,
        endAdornment: pw && <InputAdornment position="end"><IconButton size="small" onClick={() => setShow(!show)}>{show ? <VisibilityOff /> : <Visibility />}</IconButton></InputAdornment> }} />
    </Box>
  );
}

export function AuthShell({ children }) {
  const bullets = ['أنشئ دوراتك وأضف مصادرها واختباراتها', 'نظّم البث المباشر مع طلبتك', 'تابع المشتركين والأرباح من مكان واحد'];
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex' }}>
      <Box sx={{ flex: '0 0 26%', maxWidth: 390, display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'center', gap: 3, p: 4, color: '#fff', bgcolor: '#5340C8', position: 'relative', overflow: 'hidden' }}>
        <Box sx={{ position: 'absolute', top: -120, insetInlineStart: -80, width: 320, height: 320, borderRadius: '50%', bgcolor: 'rgba(255,255,255,.08)' }} />
        <Box sx={{ position: 'absolute', bottom: -140, insetInlineEnd: -90, width: 320, height: 320, borderRadius: '50%', bgcolor: 'rgba(255,255,255,.08)' }} />
        <Typography variant="h4" fontWeight={700} lineHeight={1.5} sx={{ position: 'relative' }}>درّس طلبتك وأدِر دوراتك بسهولة.</Typography>
        <Typography sx={{ opacity: 0.85, position: 'relative' }}>أنشئ محتواك التعليمي وتابع أداءه من لوحة واحدة.</Typography>
        {bullets.map(b => <Box key={b} sx={{ display: 'flex', gap: 1.5, position: 'relative' }}><CheckCircleOutline fontSize="small" />{b}</Box>)}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', p: 3, bgcolor: 'background.default' }}>{children}</Box>
    </Box>
  );
}
