import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, MenuItem, Switch, FormControlLabel, Alert } from '@mui/material';
import { PhotoCamera } from '@mui/icons-material';
import { api, errMsg, findMatieres, mediaUrl } from './api';
import { useApp } from './ctx';
import { Fld } from './ui';

// ---- Matières autorisées (المواد التي تدرّسها) : tirées de GET /teachers/statistique ----
let matieresCache = null;
export function useMatieres() {
  const [matieres, setMatieres] = useState(matieresCache || []);
  const [loading, setLoading] = useState(matieresCache === null);
  useEffect(() => {
    if (matieresCache !== null) return;
    api.get('/teachers/statistique')
      .then(r => { matieresCache = findMatieres(r.data); setMatieres(matieresCache); })
      .catch(() => {}).finally(() => setLoading(false));
  }, []);
  return { matieres, loading };
}
export const matierLabel = m => [m.matier, m.filier, m.niveau].filter(Boolean).join(' • ');

// ---- Petits éléments partagés par la liste et le détail ----
export const fmtMoney = v => (Number.isNaN(Number(v)) ? String(v ?? '—') : `${Number(v).toLocaleString('en-US')} دج`);
const COUNTS = [['pdf', 'PDF', 'fa-regular fa-file-pdf'], ['video', 'فيديو', 'fa-regular fa-circle-play'], ['ressource', 'موارد', 'fa-solid fa-paperclip'], ['qcm', 'QCM', 'fa-regular fa-circle-question']];
export function CourseCounts({ counts }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
      {COUNTS.map(([k, label, icon]) => (
        <Box key={k} sx={{ textAlign: 'center', py: 1, borderRadius: '12px', bgcolor: 'primary.light', color: 'primary.dark' }}>
          <i className={icon} aria-hidden="true" style={{ fontSize: 14 }} />
          <Typography fontWeight={800} lineHeight={1.3}>{counts?.[k] ?? 0}</Typography>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>{label}</Typography>
        </Box>))}
    </Box>
  );
}
export function MiniStat({ label, value }) {
  return (
    <Box sx={{ flex: 1, minWidth: 0, p: 1.25, borderRadius: '12px', border: 1, borderColor: 'divider' }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography fontWeight={800} noWrap>{value}</Typography>
    </Box>
  );
}

// ---- Création / modification d'un cours ----
// create : POST /courses (form-data)  ·  update : POST /courses/update (form-data, avec id)
export function CourseFormDialog({ course, matieres, onClose, onSaved }) {
  const { notify } = useApp();
  const edit = !!course;
  const [f, setF] = useState({
    title: course?.title ?? '', price: course?.price ?? '', description: course?.description ?? '',
    matier_id: course?.matier_id ?? course?.matier?.id ?? '', free: !!course?.free,
  });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : mediaUrl(course?.image)), [file, course]);
  useEffect(() => () => { if (file && preview) URL.revokeObjectURL(preview); }, [file, preview]);
  // matière par défaut = la première matière autorisée
  useEffect(() => { if (!f.matier_id && matieres[0]) setF(x => ({ ...x, matier_id: matieres[0].id })); }, [matieres]); // eslint-disable-line
  const set = k => e => setF({ ...f, [k]: e.target.value });

  const submit = async e => {
    e.preventDefault();
    if (!f.title.trim() || String(f.price).trim() === '' || !f.description.trim() || !f.matier_id) return notify('أكمل جميع الحقول المطلوبة', 'error');
    if (Number.isNaN(Number(f.price)) || Number(f.price) < 0) return notify('السعر غير صالح', 'error');
    if (!edit && !file) return notify('اختر صورة للدورة', 'error');
    if (file && !/^image\//.test(file.type)) return notify('الملف المختار ليس صورة', 'error');
    const fd = new FormData();
    if (edit) fd.append('id', course.id);
    fd.append('title', f.title.trim()); fd.append('price', String(f.price)); fd.append('description', f.description.trim());
    fd.append('matier_id', String(f.matier_id)); fd.append('free', f.free ? 'true' : 'false');
    if (file) fd.append('image', file);   // en modification, l'image n'est envoyée que si on en choisit une nouvelle
    try {
      setBusy(true);
      await api.post(edit ? '/courses/update' : '/courses', fd);
      notify(edit ? 'تم تحديث الدورة' : 'تم إنشاء الدورة');
      onSaved(Number(f.matier_id));
    } catch (err) { notify(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  return (
    <Dialog open onClose={() => { if (!busy) onClose(); }} fullWidth maxWidth="sm" PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle fontWeight={700}>{edit ? 'تعديل الدورة' : 'إنشاء دورة'}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        {!matieres.length && <Alert severity="warning">لا توجد مواد مصرّح لك بتدريسها، لا يمكن إنشاء دورة.</Alert>}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 96, height: 96, flex: 'none', borderRadius: '16px', overflow: 'hidden', bgcolor: 'primary.light', display: 'grid', placeItems: 'center', color: 'primary.main' }}>
            {preview ? <Box component="img" src={preview} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <PhotoCamera />}
          </Box>
          <Box>
            <Button component="label" variant="outlined" color="inherit" startIcon={<PhotoCamera />}>{file ? file.name : edit ? 'تغيير الصورة' : 'اختيار صورة *'}
              <input hidden type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] || null)} /></Button>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{edit ? 'اتركها فارغة للإبقاء على الصورة الحالية' : 'الصورة مطلوبة'}</Typography>
          </Box>
        </Box>
        <Fld label="عنوان الدورة *" placeholder="عنوان الدورة" value={f.title} onChange={set('title')} />
        <Fld label="المادة *" select value={f.matier_id} onChange={set('matier_id')}>
          {matieres.map(m => <MenuItem key={m.id} value={m.id}>{matierLabel(m)}</MenuItem>)}
        </Fld>
        <Fld label="السعر (دج) *" type="number" inputProps={{ min: 0 }} value={f.price} onChange={set('price')} />
        <Fld label="الوصف *" multiline minRows={3} value={f.description} onChange={set('description')} />
        <FormControlLabel control={<Switch checked={f.free} onChange={e => setF({ ...f, free: e.target.checked })} />} label="دورة مجانية" />
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}>
        <Button variant="outlined" color="inherit" disabled={busy} onClick={onClose}>إلغاء</Button>
        <Button type="submit" variant="contained" disabled={busy || !matieres.length}>{busy ? '...' : edit ? 'حفظ التعديلات' : 'إنشاء الدورة'}</Button>
      </DialogActions>
    </Dialog>
  );
}