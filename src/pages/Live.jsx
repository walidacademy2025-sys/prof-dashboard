import { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Button, Paper, Chip, Skeleton, IconButton, Alert, Dialog, DialogTitle, DialogContent, DialogActions, MenuItem, Switch, FormControlLabel } from '@mui/material';
import { Add, EditOutlined, DeleteOutline, OpenInNew } from '@mui/icons-material';
import { api, unwrap, errMsg } from '../api';
import { useApp } from '../ctx';
import { Confirm, Fld } from '../ui';
import { isFree, useTeacherId } from '../Courseform';
import { useMyCourses } from '../myCourses';

// ============================================================================
// Live prof — selon la collection « Dashboard Prof »
//   GET    /teachers/lives
//   POST   /courses/live      JSON { course_id?, title, description, link, free: boolean, startAt }   (création / mise à jour)
//   DELETE /courses/live/:id
// ============================================================================
const LIVE_LIST_URL = '/teachers/lives';

// true / false si le live a un champ `free`, sinon null (inconnu : on n'affiche pas de badge)
const liveFree = l => (l && l.free !== undefined && l.free !== null ? isFree({ free: l.free }) : null);

// --- date de début (clé API "startAt") ------------------------------------
// convertit une date ISO (venant du serveur) → valeur affichable dans un <input type="datetime-local">
const isoToLocalInput = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
// convertit la valeur du <input type="datetime-local"> → ISO, pour l'envoyer au serveur sous la clé "startAt"
const localInputToIso = val => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
// formatte "startAt" pour l'affichage sur la carte du بث
const fmtStartAt = iso => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('ar-DZ', { dateStyle: 'medium', timeStyle: 'short' });
};

function LiveDialog({ live, courses, onClose, onSaved }) {
  const { notify } = useApp();
  const edit = !!live;
  const [f, setF] = useState({
    course_id: live?.course_id ?? '', title: live?.title ?? '', description: live?.description ?? '',
    link: live?.link ?? '', free: liveFree(live) === true,
    startAt: isoToLocalInput(live?.startAt),
  });
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const target = courses.find(c => String(c.id) === String(f.course_id));

  const submit = async e => {
    e.preventDefault();
    if (!f.title.trim() || !f.link.trim()) return notify('أدخل العنوان والرابط', 'error');
    if (!/^https?:\/\//i.test(f.link.trim())) return notify('الرابط يجب أن يبدأ بـ http:// أو https://', 'error');
    if (!f.startAt) return notify('أدخل تاريخ ووقت بدء البث', 'error');
    const startAt = localInputToIso(f.startAt);
    if (!startAt) return notify('تاريخ البث غير صالح', 'error');
    const body = { title: f.title.trim(), description: f.description.trim(), link: f.link.trim(), free: !!f.free, startAt };   // free : booléen JSON ; startAt : ISO
    if (f.course_id !== '') body.course_id = Number(f.course_id);       // optionnel : lie le live à un cours
    else if (edit && live.id != null) body.id = live.id;               // live sans cours : identifié par son id
    try {
      setBusy(true);
      await api.post('/courses/live', body);
      notify(edit ? 'تم تحديث البث' : 'تم إنشاء البث');
      onSaved();
    } catch (err) {
      console.error('Live save error:', err.response?.status, err.response?.data);
      notify(errMsg(err), 'error');
    } finally { setBusy(false); }
  };

  return (
    <Dialog open onClose={() => { if (!busy) onClose(); }} fullWidth maxWidth="sm" PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle fontWeight={700}>{edit ? 'تعديل البث المباشر' : 'إنشاء بث مباشر'}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <Fld label="الدورة (اختياري)" select value={f.course_id} onChange={set('course_id')} disabled={edit}>
          <MenuItem value="">بدون دورة</MenuItem>
          {courses.map(c => <MenuItem key={c.id} value={c.id}>{c.title}</MenuItem>)}
        </Fld>
        {!edit && target?.live && <Alert severity="info">لهذه الدورة بث سابق، وقد يتم استبداله بهذا البث.</Alert>}
        <Fld label="العنوان *" value={f.title} onChange={set('title')} />
        <Fld label="الوصف" multiline minRows={3} value={f.description} onChange={set('description')} />
        <Fld label="رابط البث *" placeholder="https://..." value={f.link} onChange={set('link')} inputProps={{ dir: 'ltr' }} />
        <Fld label="تاريخ ووقت بدء البث *" type="datetime-local" value={f.startAt} onChange={set('startAt')} inputProps={{ dir: 'ltr' }} InputLabelProps={{ shrink: true }} />
        <FormControlLabel control={<Switch checked={!!f.free} onChange={e => setF(x => ({ ...x, free: e.target.checked }))} />} label="بث مجاني" />
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}>
        <Button variant="outlined" color="inherit" disabled={busy} onClick={onClose}>إلغاء</Button>
        <Button type="submit" variant="contained" disabled={busy}>{busy ? '...' : edit ? 'حفظ التعديلات' : 'إنشاء'}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Live() {
  const { notify } = useApp();
  const teacherId = useTeacherId();
  const { courses, loading, reload } = useMyCourses();
  const [extra, setExtra] = useState([]);
  const [loadingLives, setLoadingLives] = useState(false);
  const [notifying, setNotifying] = useState(null);
  const [form, setForm] = useState(null);     // null | { live }
  const [del, setDel] = useState(null);

  const loadExtra = () => {
    if (!LIVE_LIST_URL) return;
    setLoadingLives(true);
    api.get(LIVE_LIST_URL)
      .then(r => {
        const raw = unwrap(r);
        const list = Array.isArray(raw) ? raw : Array.isArray(raw?.lives) ? raw.lives : [];
        setExtra(list);
      })
      .catch(e => { notify(errMsg(e), 'error'); })
      .finally(() => setLoadingLives(false));
  };
  useEffect(loadExtra, []); // eslint-disable-line

  const lives = useMemo(() => {
    const courseTitles = new Map(courses.map(c => [String(c.id), c.title]));
    const linked = courses.filter(c => c.live).map(c => ({ ...(typeof c.live === 'object' ? c.live : {}), course_id: c.id, courseTitle: c.title }));
    const ids = new Set(linked.map(l => l.id).filter(x => x != null));
    const fetched = extra
      .filter(l => l && !ids.has(l.id))
      .map(l => {
        const cid = l.course_id ?? l.course?.id;
        return {
          ...l,
          ...(cid != null ? { course_id: cid } : {}),
          courseTitle: l.courseTitle ?? l.course?.title ?? (cid != null ? courseTitles.get(String(cid)) : undefined),
        };
      });
    return [...linked, ...fetched];
  }, [courses, extra]);
  const refresh = () => { reload(); loadExtra(); };
  const isLoading = loading || loadingLives;

  const doDelete = async () => {
    const l = del; setDel(null);
    if (l.id == null) return notify('لا يوجد معرّف لهذا البث', 'error');
    try { await api.delete(`/courses/live/${l.id}`); notify('تم حذف البث'); refresh(); } catch (e) { notify(errMsg(e), 'error'); }
  };

  const notifyStarting = async live => {
    const liveKey = live.id ?? live.course_id ?? live.title;
    if (notifying != null) return;
    try {
      setNotifying(liveKey);
      const courseId = Number(live.course_id);
      await api.post('/courses/live/notify-starting', {
        course_id: Number.isInteger(courseId) && courseId > 0 ? courseId : null,
        teacher_id: teacherId,
      });
      notify('تم إرسال إشعار بدء البث');
    } catch (e) {
      notify(errMsg(e), 'error');
    } finally {
      setNotifying(null);
    }
  };

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box><Typography variant="h5" fontWeight={800}>البث المباشر</Typography>
          <Typography color="text.secondary">أنشئ بثًّا مباشرًا واربطه بإحدى دوراتك إن أردت.</Typography></Box>
        <Button variant="contained" startIcon={<Add />} onClick={() => setForm({ live: null })} sx={{ height: 48 }}>إنشاء بث</Button>
      </Box>
      {isLoading && <Skeleton variant="rounded" height={140} sx={{ borderRadius: '28px' }} />}
      {!isLoading && !lives.length && (
        <Paper sx={{ p: 4, textAlign: 'center', borderRadius: '28px', boxShadow: 'none' }}>
          <Typography color="text.secondary">لا توجد بثوث مرتبطة بدوراتك حاليًا.</Typography>
        </Paper>)}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 2.5 }}>
        {lives.map((l, i) => {
          const lf = liveFree(l);
          const startTime = l.startAt ? new Date(l.startAt).getTime() : NaN;
          const timeUntilStart = startTime - Date.now();
          const canNotifyStarting = Number.isFinite(startTime) && timeUntilStart >= 0 && timeUntilStart < 12 * 60 * 60 * 1000;
          return (
            <Paper key={l.id ?? `c${l.course_id}-${i}`} sx={{ p: 2.5, borderRadius: '28px', boxShadow: 'none', display: 'grid', gap: 1.5, alignContent: 'start' }}>
              <Typography sx={{ fontWeight: 800, fontSize: 18, lineHeight: 1.5 }}>{l.title}</Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {l.courseTitle && <Chip size="small" label={l.courseTitle} sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 700 }} />}
                {lf === true && <Chip size="small" color="success" label="مجاني" />}
                {lf === false && <Chip size="small" label="مدفوع" />}
              </Box>
              {l.description && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{l.description}</Typography>}
              {fmtStartAt(l.startAt) && (
                <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <i className="fa-regular fa-clock" aria-hidden="true" /> {fmtStartAt(l.startAt)}
                </Typography>)}
              {canNotifyStarting && (
                <Button
                  variant="outlined"
                  onClick={() => notifyStarting(l)}
                  disabled={notifying != null}
                  fullWidth
                >
                  {notifying === (l.id ?? l.course_id ?? l.title) ? '...' : 'إشعار بدء البث'}
                </Button>
              )}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Button variant="contained" fullWidth component="a" href={l.link} target="_blank" rel="noreferrer" startIcon={<OpenInNew />} disabled={!l.link}>فتح الرابط</Button>
                <IconButton onClick={() => setForm({ live: l })} aria-label="تعديل"><EditOutlined /></IconButton>
                <IconButton onClick={() => setDel(l)} color="error" aria-label="حذف"><DeleteOutline /></IconButton>
              </Box>
            </Paper>);
        })}
      </Box>
      {form && <LiveDialog live={form.live} courses={courses} onClose={() => setForm(null)} onSaved={() => { setForm(null); refresh(); }} />}
      {del && <Confirm text={`حذف البث «${del.title}» ؟`} onYes={doDelete} onClose={() => setDel(null)} />}
    </Box>
  );
}