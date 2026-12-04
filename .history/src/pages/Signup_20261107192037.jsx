import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Paper, Button, Typography, Box, MenuItem, TextField, Chip, Avatar } from '@mui/material';
import { PersonOutline, MailOutline, LockOutlined, PhotoCamera } from '@mui/icons-material';
import { api, unwrap, errMsg, DEVICE } from '../api';
import { useApp } from '../ctx';
import { AuthShell, Fld } from '../ui';

export default function Signup() {
  const { notify, login } = useApp(); const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ gender: 'male' });
  const [matieres, setMatieres] = useState([]);   // liste des matières si l'API la fournit
  const [ids, setIds] = useState([]);              // matiereIds choisis
  const [img, setImg] = useState(null);           // photo de profil choisie (clé envoyée : profileImage)
  const preview = useMemo(() => (img ? URL.createObjectURL(img) : undefined), [img]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const set = k => e => setF({ ...f, [k]: e.target.value });

  // Hypothèse : GET /matieres renvoie les matières. Absent de la collection Postman → repli sur saisie manuelle des IDs.
  useEffect(() => {
    let alive = true;
    api.get('/matieres').then(r => { const l = unwrap(r); if (alive && Array.isArray(l)) setMatieres(l); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const submit = async () => {
    if (!f.name || !f.email || !f.phone) return notify('أكمل جميع الحقول', 'error');
    if ((f.password || '').length < 8) return notify('كلمة المرور يجب أن تكون 8 أحرف على الأقل', 'error');
    if (f.password !== f.confirm) return notify('كلمتا المرور غير متطابقتين', 'error');
    const matiereIds = (matieres.length ? ids : (f.matiereText || '').split(',')).map(x => Number(String(x).trim())).filter(Number.isFinite).filter(Boolean);
    if (!matiereIds.length) return notify('اختر مادة واحدة على الأقل', 'error');
    // POST /auth/signup — JSON (comme Postman) ; si une photo est choisie : multipart/form-data avec la clé profileImage
    const body = {
      email: f.email, password: f.password, name: f.name, gender: f.gender,
      phone: '+213' + f.phone.replace(/\D/g, '').replace(/^0+/, ''),
      type: 'teacher', device: DEVICE, matiereIds,
    };
    let payloadToSend = body;
    if (img) {
      const fd = new FormData();
      Object.entries(body).forEach(([k, v]) => { if (k !== 'device' && k !== 'matiereIds') fd.append(k, v); });
      fd.append('device', JSON.stringify(DEVICE));
      fd.append('matiereIds', JSON.stringify(matiereIds));
      fd.append('profileImage', img);
      payloadToSend = fd;
    }
    setBusy(true);
    try {
      const { data } = await api.post('/auth/signup', payloadToSend);
      const payload = data?.data ?? data ?? {};
      const t = payload.token ?? data?.token ?? null;
      const profile = payload.profile ?? payload.user ?? null;
      if (t) { login(t, profile); nav('/'); }
      else { notify('تم إنشاء الحساب، سجّل الدخول'); nav('/login'); }
    } catch (e) { notify(errMsg(e), 'error'); } finally { setBusy(false); }
  };

  return (
    <AuthShell>
      <Paper sx={{ p: { xs: 3, sm: 5 }, width: '100%', maxWidth: 940, borderRadius: 3, display: 'grid', gap: 2.5, boxShadow: '0 12px 32px rgba(51,38,115,.08)' }}>
        <Box><Typography variant="h4" fontWeight={700}>انضم كأستاذ</Typography>
          <Typography color="text.secondary">أنشئ حسابك لتبدأ في نشر دوراتك وتدريس طلبتك.</Typography></Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <Box sx={{ gridColumn: '1/-1', display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar src={preview} sx={{ width: 64, height: 64, bgcolor: 'primary.light', color: 'primary.dark' }}><PersonOutline /></Avatar>
            <Button component="label" variant="outlined" color="inherit" startIcon={<PhotoCamera />}>صورة الملف الشخصي
              <input hidden type="file" accept="image/*" onChange={e => setImg(e.target.files[0] || null)} /></Button>
            {img && <Button color="inherit" onClick={() => setImg(null)}>إزالة</Button>}
          </Box>
          <Fld label="الاسم الكامل" icon={<PersonOutline />} placeholder="اسمك الكامل" value={f.name || ''} onChange={set('name')} />
          <Box><Typography variant="body2" fontWeight={500} color="text.secondary" mb={0.75}>الجنس</Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>{[['male', 'ذكر'], ['female', 'أنثى']].map(([v, l]) => (
              <Button key={v} fullWidth variant="outlined" onClick={() => setF({ ...f, gender: v })}
                sx={{ height: 48, color: f.gender === v ? 'primary.dark' : 'text.primary', bgcolor: f.gender === v ? 'primary.light' : 'background.paper', borderColor: f.gender === v ? 'primary.main' : 'divider' }}>{l}</Button>))}</Box></Box>
          <Fld label="البريد الإلكتروني" icon={<MailOutline />} type="email" placeholder="name@example.com" value={f.email || ''} onChange={set('email')} />
          <Box><Typography variant="body2" fontWeight={500} color="text.secondary" mb={0.75}>رقم الهاتف</Typography>
            <Box sx={{ display: 'flex', gap: 1, direction: 'ltr' }}>
              <TextField select value="+213" sx={{ width: 110 }}><MenuItem value="+213">+213</MenuItem></TextField>
              <TextField fullWidth placeholder="5XX XX XX XX" value={f.phone || ''} onChange={set('phone')} /></Box></Box>
          <Fld label="كلمة المرور" icon={<LockOutlined />} type="password" placeholder="أنشئ كلمة مرور" value={f.password || ''} onChange={set('password')} />
          <Fld label="تأكيد كلمة المرور" icon={<LockOutlined />} type="password" placeholder="أعد كتابة كلمة المرور" value={f.confirm || ''} onChange={set('confirm')} />
          {matieres.length ? (
            <Fld label="المواد التي تدرّسها" select sx={{ gridColumn: '1/-1' }} value={ids}
              onChange={e => setIds(e.target.value)} SelectProps={{ multiple: true, renderValue: sel => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{sel.map(id => <Chip key={id} size="small" label={matieres.find(m => m.id === id)?.name ?? id} />)}</Box>) }}>
              {matieres.map(m => <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}
            </Fld>
          ) : (
            <Fld label="معرّفات المواد (مفصولة بفاصلة)" sx={{ gridColumn: '1/-1' }} placeholder="1, 2" value={f.matiereText || ''} onChange={set('matiereText')} />
          )}
          <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1/-1' }}>استخدم 8 أحرف على الأقل.</Typography>
        </Box>

        <Button fullWidth variant="contained" disabled={busy} sx={{ height: 52, fontSize: 16 }} onClick={submit}>{busy ? '...' : 'إنشاء الحساب'}</Button>
        <Typography variant="body2" align="center">لديك حساب؟ <Link to="/login">تسجيل الدخول</Link></Typography>
      </Paper>
    </AuthShell>
  );
}