import { useEffect, useState } from 'react';
import { Box, Typography, Paper, Avatar, Chip, TextField, MenuItem, Button } from '@mui/material';
import { api, pickProfile, errMsg, mediaUrl } from '../api';
import { useApp } from '../ctx';

// Endpoint de modification du profil prof : absent de la collection Postman → à confirmer avec le backend.
const UPDATE_PROFILE = { method: 'post', url: '/teachers/profile' };

const fmtDate = iso => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};
const fmtGender = g => ({ male: 'ذكر', female: 'أنثى' }[String(g || '').toLowerCase()] || g || '—');
const makeForm = p => ({ email: p?.email || '', name: p?.name || '', phone: p?.phone || '', gender: p?.gender || 'male' });
// Matières du prof : on accepte plusieurs noms de clé possibles selon la réponse du backend.
const matieresOf = p => {
  const l = p?.matieres ?? p?.matiere ?? p?.matiers ?? p?.teacherMatieres ?? [];
  return (Array.isArray(l) ? l : []).map(m => (typeof m === 'string' ? m : m.matier ?? m.name ?? m.matiere?.name)).filter(Boolean);
};

// Dark-mode tints exactly matching the statistics page (light hex -> statistics dark rgba).
const DARK_TINT = {
  '#E6F0FF': 'rgba(37,99,235,.18)',   // BLUE
  '#E7F7EE': 'rgba(22,163,74,.16)',   // GREEN
  '#E2F7FA': 'rgba(8,145,178,.18)',   // CYAN
  '#F0EAFF': 'rgba(112,71,232,.22)',  // PURPLE
  '#FFF8E1': 'rgba(180,83,9,.2)',     // AMBER
  '#EAEDFF': 'rgba(79,70,229,.2)',    // INDIGO
  '#FFF2E2': 'rgba(234,140,0,.18)',   // ORANGE
  '#FDE9F3': 'rgba(219,39,119,.18)',  // PINK
};

const darkTint = hex => DARK_TINT[String(hex || '').toUpperCase()] || hex;

// Brighter icon color for dark mode (statistics-style accents).
const DARK_COLOR = {
  '#2563EB': '#60A5FA', // BLUE
  '#16A34A': '#4ADE80', // GREEN
  '#0891B2': '#22D3EE', // CYAN
  '#7047E8': '#A78BFA', // PURPLE
  '#B45309': '#FCD34D', // AMBER
  '#4F46E5': '#818CF8', // INDIGO
  '#EA8C00': '#FBBF24', // ORANGE
  '#DB2777': '#F472B6', // PINK
};

const darkColor = hex => DARK_COLOR[String(hex || '').toUpperCase()] || hex;

function StatCard({ icon, bg, color, label, value }) {
  return (
    <Paper sx={{
      p: '18px 20px', borderRadius: '22px', border: 1, borderColor: 'divider', boxShadow: 'none',
      bgcolor: 'background.paper',
      display: 'flex', alignItems: 'center', gap: 1.75, flex: 1, minWidth: 220,
    }}>
      <Box
        sx={(t) => ({
          width: 52, height: 52, borderRadius: '16px', display: 'grid', placeItems: 'center', fontSize: 22,
          bgcolor: t.palette.mode === 'dark' ? darkTint(bg) : bg,
          color: t.palette.mode === 'dark' ? darkColor(color) : color,
        })}
      >
        <i className={icon} aria-hidden="true" />
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.2, minWidth: 0 }}>
        <Typography sx={{ color: 'text.secondary', fontSize: 13.5, fontWeight: 500 }}>{label}</Typography>
        <Typography sx={{ color: 'text.primary', fontSize: 17, fontWeight: 700, wordBreak: 'break-word' }}>{value}</Typography>
      </Box>
    </Paper>
  );
}

export default function Profile() {
  const { profile, login, saveProfile, notify } = useApp();
  const [form, setForm] = useState(makeForm(profile));
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => { if (profile) setForm(makeForm(profile)); }, [profile]);
  // Rafraîchit le profil depuis GET /auth/profile
  useEffect(() => { api.get('/auth/profile').then(r => saveProfile(pickProfile(r))).catch(() => {}); }, []); // eslint-disable-line

  if (!profile) return <Typography color="text.secondary">لا توجد بيانات للملف الشخصي.</Typography>;

  const matieres = matieresOf(profile);
  const updateField = key => e => setForm({ ...form, [key]: e.target.value });
  const handleSubmit = async e => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    if (!token) return notify('لم يتم العثور على جلسة دخول', 'error');
    if (!form.email || !form.name || !form.phone) return notify('أكمل الحقول المطلوبة: البريد، الاسم، والهاتف', 'error');
    if (file) {
      const okType = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'image/avif'].includes(file.type) || /\.(jpe?g|png|webp|avif)$/i.test(file.name);
      if (!okType) return notify('صيغة الصورة غير مدعومة. استخدم JPEG، PNG، WebP، JPG أو AVIF', 'error');
      if (file.size > 5 * 1024 * 1024) return notify('حجم الصورة يجب أن يكون أقل من 5 MB', 'error');
    }
    const fd = new FormData();
    fd.append('email', form.email); fd.append('name', form.name); fd.append('phone', form.phone);
    fd.append('gender', form.gender === 'female' ? 'female' : 'male');
    if (file) fd.append('profileImage', file);
    try {
      setSaving(true);
      const { data } = await api[UPDATE_PROFILE.method](UPDATE_PROFILE.url, fd);
      const updated = data?.teacher || data?.profile || data?.data || data;
      login(token, updated && typeof updated === 'object' ? { ...profile, ...updated } : profile);
      setIsEditing(false); setFile(null);
      notify('تم تحديث الملف الشخصي بنجاح', 'success');
    } catch (e2) {
      const status = e2.response?.status;
      if (status === 400) notify('بيانات غير صالحة. تأكد من البريد الإلكتروني والحقول.', 'error');
      else if (status === 409) notify('هذا البريد الإلكتروني مستخدم من قبل', 'error');
      else notify(errMsg(e2), 'error');
    } finally { setSaving(false); }
  };

  const profileView = (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Paper sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: '28px', border: 1, borderColor: 'divider', boxShadow: 'none', bgcolor: 'background.paper', display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: 'wrap' }}>
        <Avatar src={mediaUrl(profile.profileImage)} alt={profile.name} sx={{ width: 96, height: 96, bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 700, fontSize: 34 }}>
          {(profile.name || '?').charAt(0).toUpperCase()}
        </Avatar>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0, flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontSize: 24, fontWeight: 800, color: 'text.primary' }}>{profile.name || '—'}</Typography>
            {profile.active !== undefined && <Chip size="small" label={profile.active ? 'نشط' : 'غير نشط'} sx={{ fontWeight: 700, bgcolor: profile.active ? 'rgba(22,163,74,.16)' : 'rgba(220,38,38,.16)', color: profile.active ? 'success.light' : 'error.light' }} />}
          </Box>
          <Typography sx={{ color: 'text.secondary', fontSize: 15 }}>أستاذ</Typography>
          {!!matieres.length && (
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.5 }}>
              {matieres.map(b => <Chip key={b} size="small" label={b} sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 700 }} />)}
            </Box>
          )}
        </Box>
        <Button variant="contained" startIcon={<i className="fa-solid fa-pen-to-square" aria-hidden="true" />}
          sx={{ alignSelf: 'center', flexShrink: 0, borderRadius: '12px', fontWeight: 700 }}
          onClick={() => { setForm(makeForm(profile)); setFile(null); setIsEditing(true); }}>
          تعديل الملف الشخصي
        </Button>
      </Paper>

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <StatCard icon="fa-regular fa-envelope" bg="#E6F0FF" color="#2563EB" label="البريد الإلكتروني" value={profile.email || '—'} />
        <StatCard icon="fa-solid fa-phone" bg="#E7F7EE" color="#16A34A" label="الهاتف" value={profile.phone || '—'} />
        <StatCard icon="fa-regular fa-user" bg="#E2F7FA" color="#0891B2" label="الجنس" value={fmtGender(profile.gender)} />
      </Box>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <StatCard icon="fa-regular fa-calendar-plus" bg="#FFF2E2" color="#EA8C00" label="تاريخ الإنشاء" value={fmtDate(profile.createdAt)} />
        <StatCard icon="fa-regular fa-clock" bg="#FDE9F3" color="#DB2777" label="آخر تحديث" value={fmtDate(profile.updatedAt)} />
      </Box>
    </Box>
  );

  const editForm = (
    <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, borderRadius: '28px', border: 1, borderColor: 'divider', boxShadow: 'none', bgcolor: 'background.paper', display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Typography sx={{ fontSize: 20, fontWeight: 800, color: 'text.primary' }}>تعديل الملف الشخصي</Typography>
        <Button variant="outlined" onClick={() => setIsEditing(false)}>إلغاء</Button>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <TextField label="الاسم" value={form.name} onChange={updateField('name')} fullWidth />
        <TextField label="البريد الإلكتروني" type="email" value={form.email} onChange={updateField('email')} fullWidth />
        <TextField label="رقم الهاتف" value={form.phone} onChange={updateField('phone')} fullWidth />
        <TextField select label="الجنس" value={form.gender} onChange={updateField('gender')} fullWidth>
          <MenuItem value="male">ذكر</MenuItem>
          <MenuItem value="female">أنثى</MenuItem>
        </TextField>
        <Box sx={{ gridColumn: '1 / -1' }}>
          <Typography sx={{ mb: 1, color: 'text.secondary', fontWeight: 600 }}>الصورة الشخصية</Typography>
          <Button component="label" variant="outlined" sx={{ height: 48 }}>
            {file ? file.name : 'اختيار صورة (اختياري)'}
            <input hidden type="file" accept="image/jpeg,image/png,image/webp,image/jpg,image/avif" onChange={e => setFile(e.target.files?.[0] || null)} />
          </Button>
          <Typography variant="caption" sx={{ display: 'block', mt: 1, color: 'text.secondary' }}>JPEG, PNG, WebP, JPG, AVIF • حتى 5 MB</Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Button type="submit" variant="contained" disabled={saving} sx={{ minWidth: 220 }}>{saving ? 'جارٍ الحفظ...' : 'حفظ الملف الشخصي'}</Button>
        <Button variant="text" onClick={() => setIsEditing(false)}>العودة للعرض</Button>
      </Box>
    </Paper>
  );

  return isEditing ? editForm : profileView;
}