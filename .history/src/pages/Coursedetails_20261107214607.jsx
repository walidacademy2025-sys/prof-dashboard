import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Box, Typography, Button, Paper, Chip, Skeleton, Alert } from '@mui/material';
import { ArrowForward, EditOutlined, DeleteOutline } from '@mui/icons-material';
import { api, unwrap, errMsg, mediaUrl } from '../api';
import { useApp } from '../ctx';
import { Confirm } from '../ui';
import { CourseFormDialog, CourseCounts, MiniStat, fmtMoney, useMatieres } from '../CourseForm';

export default function CourseDetails() {
  const { id } = useParams(); const nav = useNavigate(); const { state } = useLocation(); const { notify } = useApp();
  const { matieres } = useMatieres();
  const [c, setC] = useState(state?.course || null);   // données de la liste, complétées par GET /courses/:id
  const [err, setErr] = useState(null);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);

  const load = useCallback(() => api.get(`/courses/${id}`).then(r => {
    const raw = unwrap(r); const d = raw?.course ?? (Array.isArray(raw) ? raw[0] : raw);
    if (d && typeof d === 'object') setC(prev => ({ ...prev, ...d }));
    setErr(null);
  }).catch(e => { if (!state?.course) setErr(errMsg(e)); }), [id]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);

  const doDelete = async () => {
    setDel(false);
    try { await api.delete(`/courses/${id}`); notify('تم حذف الدورة'); nav('/courses', { replace: true }); } catch (e) { notify(errMsg(e), 'error'); }
  };

  const back = <Button startIcon={<ArrowForward />} color="inherit" onClick={() => nav('/courses')} sx={{ justifySelf: 'start' }}>العودة إلى الدورات</Button>;
  if (!c) return <Box sx={{ display: 'grid', gap: 2 }}>{back}{err ? <Alert severity="error">{err}</Alert> : <Skeleton variant="rounded" height={320} sx={{ borderRadius: '28px' }} />}</Box>;

  const img = mediaUrl(c.image); const m = c.matier;
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      {back}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '340px 1fr' }, gap: 3, alignItems: 'start' }}>
        {/* photo carrée au début de la page */}
        <Box sx={{ aspectRatio: '1 / 1', borderRadius: '28px', overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: 'primary.light', display: 'grid', placeItems: 'center', color: 'primary.main' }}>
          {img ? <Box component="img" src={img} alt={c.title} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <i className="fa-regular fa-image" aria-hidden="true" style={{ fontSize: 56 }} />}
        </Box>

        <Paper sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: '28px', boxShadow: 'none', display: 'grid', gap: 2 }}>
          <Typography variant="h4" fontWeight={800} lineHeight={1.4}>{c.title}</Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {[m?.matier, m?.filier, m?.niveau].filter(Boolean).map(t => <Chip key={t} label={t} sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 700 }} />)}
            {c.free && <Chip color="success" label="مجانية" />}
          </Box>
          <Typography sx={{ fontWeight: 800, fontSize: 24 }}>{c.free ? 'مجاني' : fmtMoney(c.price)}</Typography>
          {c.description && <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.9 }}>{c.description}</Typography>}
          {c.counts && <CourseCounts counts={c.counts} />}
          {(c.totalSales !== undefined || c.totalProfit !== undefined) && (
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <MiniStat label="إجمالي المبيعات" value={c.totalSales ?? 0} />
              <MiniStat label="إجمالي الأرباح" value={fmtMoney(c.totalProfit ?? 0)} />
            </Box>)}
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<EditOutlined />} onClick={() => setEdit(true)}>تعديل الدورة</Button>
            <Button variant="outlined" color="error" startIcon={<DeleteOutline />} onClick={() => setDel(true)}>حذف الدورة</Button>
          </Box>
        </Paper>
      </Box>

      {edit && <CourseFormDialog course={c} matieres={matieres} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} />}
      {del && <Confirm text={`حذف الدورة «${c.title}» ؟`} onYes={doDelete} onClose={() => setDel(false)} />}
    </Box>
  );
}import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Box, Typography, Button, Paper, Chip, Skeleton, Alert } from '@mui/material';
import { ArrowForward, EditOutlined, DeleteOutline } from '@mui/icons-material';
import { api, unwrap, errMsg, mediaUrl } from '../api';
import { useApp } from '../ctx';
import { Confirm } from '../ui';
import { CourseFormDialog, CourseCounts, MiniStat, fmtMoney, useMatieres } from '../CourseForm';

export default function CourseDetails() {
  const { id } = useParams(); const nav = useNavigate(); const { state } = useLocation(); const { notify } = useApp();
  const { matieres } = useMatieres();
  const [c, setC] = useState(state?.course || null);   // données de la liste, complétées par GET /courses/:id
  const [err, setErr] = useState(null);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);

  const load = useCallback(() => api.get(`/courses/${id}`).then(r => {
    const raw = unwrap(r); const d = raw?.course ?? (Array.isArray(raw) ? raw[0] : raw);
    if (d && typeof d === 'object') setC(prev => ({ ...prev, ...d }));
    setErr(null);
  }).catch(e => { if (!state?.course) setErr(errMsg(e)); }), [id]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);

  const doDelete = async () => {
    setDel(false);
    try { await api.delete(`/courses/${id}`); notify('تم حذف الدورة'); nav('/courses', { replace: true }); } catch (e) { notify(errMsg(e), 'error'); }
  };

  const back = <Button startIcon={<ArrowForward />} color="inherit" onClick={() => nav('/courses')} sx={{ justifySelf: 'start' }}>العودة إلى الدورات</Button>;
  if (!c) return <Box sx={{ display: 'grid', gap: 2 }}>{back}{err ? <Alert severity="error">{err}</Alert> : <Skeleton variant="rounded" height={320} sx={{ borderRadius: '28px' }} />}</Box>;

  const img = mediaUrl(c.image); const m = c.matier;
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      {back}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '340px 1fr' }, gap: 3, alignItems: 'start' }}>
        {/* photo carrée au début de la page */}
        <Box sx={{ aspectRatio: '1 / 1', borderRadius: '28px', overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: 'primary.light', display: 'grid', placeItems: 'center', color: 'primary.main' }}>
          {img ? <Box component="img" src={img} alt={c.title} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <i className="fa-regular fa-image" aria-hidden="true" style={{ fontSize: 56 }} />}
        </Box>

        <Paper sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: '28px', boxShadow: 'none', display: 'grid', gap: 2 }}>
          <Typography variant="h4" fontWeight={800} lineHeight={1.4}>{c.title}</Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {[m?.matier, m?.filier, m?.niveau].filter(Boolean).map(t => <Chip key={t} label={t} sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 700 }} />)}
            {c.free && <Chip color="success" label="مجانية" />}
          </Box>
          <Typography sx={{ fontWeight: 800, fontSize: 24 }}>{c.free ? 'مجاني' : fmtMoney(c.price)}</Typography>
          {c.description && <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.9 }}>{c.description}</Typography>}
          {c.counts && <CourseCounts counts={c.counts} />}
          {(c.totalSales !== undefined || c.totalProfit !== undefined) && (
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <MiniStat label="إجمالي المبيعات" value={c.totalSales ?? 0} />
              <MiniStat label="إجمالي الأرباح" value={fmtMoney(c.totalProfit ?? 0)} />
            </Box>)}
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<EditOutlined />} onClick={() => setEdit(true)}>تعديل الدورة</Button>
            <Button variant="outlined" color="error" startIcon={<DeleteOutline />} onClick={() => setDel(true)}>حذف الدورة</Button>
          </Box>
        </Paper>
      </Box>

      {edit && <CourseFormDialog course={c} matieres={matieres} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} />}
      {del && <Confirm text={`حذف الدورة «${c.title}» ؟`} onYes={doDelete} onClose={() => setDel(false)} />}
    </Box>
  );
}