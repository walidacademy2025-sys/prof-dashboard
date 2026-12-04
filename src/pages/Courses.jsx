import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Paper, Chip, Skeleton, Alert, IconButton,
  TextField, InputAdornment,
} from '@mui/material';
import { Add, EditOutlined, DeleteOutline, Search, Clear } from '@mui/icons-material';
import { api, errMsg, mediaUrl } from '../api';
import { useApp } from '../ctx';
import { Confirm } from '../ui';
import { CourseFormDialog, CourseCounts, MiniStat, fmtMoney, useMatieres, isFree } from '../Courseform';
import { useMyCoursesData } from '../myCourses';

function CourseCard({ c, onOpen, onEdit, onDelete }) {
  const img = mediaUrl(c.image);
  const niveau = c.matier?.niveau;
  const free = isFree(c);
  return (
    <Paper sx={{ borderRadius: '28px', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: 'none' }}>
      {/* photo carrée en haut de la carte */}
      <Box onClick={onOpen} sx={{ cursor: 'pointer', aspectRatio: '1 / 1', bgcolor: 'primary.light', display: 'grid', placeItems: 'center', color: 'primary.main' }}>
        {img ? <Box component="img" src={img} alt={c.title} loading="lazy" decoding="async" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <i className="fa-regular fa-image" aria-hidden="true" style={{ fontSize: 40 }} />}
      </Box>
      <Box sx={{ p: 2, display: 'grid', gap: 1.5 }}>
        <Typography onClick={onOpen} sx={{ cursor: 'pointer', fontWeight: 800, fontSize: 18, lineHeight: 1.5 }}>{c.title}</Typography>
        {c.matier?.matier && <Chip size="small" label={niveau ? `${c.matier.matier} • ${niveau}` : c.matier.matier} sx={{ justifySelf: 'start', bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 700 }} />}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 20 }}>{free ? 'مجاني' : fmtMoney(c.price)}</Typography>
          {free && <Chip size="small" color="success" label="FREE" />}
        </Box>
        <CourseCounts counts={c.counts} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <MiniStat label="إجمالي المبيعات" value={c.totalSales ?? 0} />
          <MiniStat label="إجمالي الأرباح" value={fmtMoney(c.totalProfit ?? 0)} />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button variant="contained" fullWidth onClick={onOpen}>عرض الدورة</Button>
          <IconButton onClick={onEdit} aria-label="تعديل"><EditOutlined /></IconButton>
          <IconButton onClick={onDelete} color="error" aria-label="حذف"><DeleteOutline /></IconButton>
        </Box>
      </Box>
    </Paper>
  );
}

export default function Courses() {
  const { notify } = useApp(); const nav = useNavigate();
  const { matieres } = useMatieres();
  // GET /courses/me via le cache partagé : affichage instantané au retour sur la page, rafraîchi en arrière-plan
  const { data, err, reload } = useMyCoursesData();   // [{ filierId, filierName, modules: [{ moduleId, moduleName, courses }] }]
  const [selF, setSelF] = useState(null);       // filière choisie (par défaut : la 1re)
  const [selM, setSelM] = useState(null);       // module choisi (par défaut : le 1er)
  const [form, setForm] = useState(null);       // null | { course }
  const [del, setDel] = useState(null);
  const [q, setQ] = useState('');               // texte de recherche (nom / شعبة / مادة)
  const [showAll, setShowAll] = useState(false); // afficher toutes les دورات sans passer par شعبة/مادة

  // liste plate de TOUTES les دورات (avec le nom de la شعبة/المادة attaché) : sert à la recherche et à "عرض الكل"
  const allCourses = useMemo(() => {
    const out = [];
    (data || []).forEach(f => (f.modules || []).forEach(m => (m.courses || []).forEach(c => {
      out.push({ ...c, _filierName: f.filierName, _moduleName: m.moduleName });
    })));
    return out;
  }, [data]);

  const query = q.trim().toLowerCase();
  const searching = query !== '';
  const searchResults = useMemo(() => {
    if (!searching) return [];
    return allCourses.filter(c => {
      const hay = [c.title, c.matier?.matier, c.matier?.filier, c.matier?.niveau, c._filierName, c._moduleName]
        .filter(Boolean).join(' ').toLowerCase();
      return hay.includes(query);
    });
  }, [allCourses, query, searching]);

  const filier = data?.find(x => x.filierId === selF) ?? data?.[0];
  const modules = filier?.modules ?? [];
  const mod = modules.find(m => m.moduleId === selM) ?? modules[0];
  const courses = mod?.courses ?? [];

  // ما يُعرض فعليًا في الشبكة : نتائج البحث (إن وُجد بحث) > عرض الكل > الشعبة/المادة المختارة
  const visibleCourses = searching ? searchResults : showAll ? allCourses : courses;

  const pickFilier = id => { setSelF(id); setSelM(null); };
  const onSaved = matierId => {
    const m = matieres.find(x => x.id === matierId);
    if (m) { setSelF(m.filier_id); setSelM(m.id); }   // on se place sur la matière du cours enregistré
    setForm(null); reload();
  };
  const doDelete = async () => {
    const c = del; setDel(null);
    try { await api.delete(`/courses/${c.id}`); notify('تم حذف الدورة'); reload(); } catch (e) { notify(errMsg(e), 'error'); }
  };
  const selBtn = on => ({ borderRadius: '12px', fontWeight: 700, ...(on ? {} : { color: 'text.primary', borderColor: 'divider' }) });

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box><Typography variant="h5" fontWeight={800}>دوراتي</Typography>
          <Typography color="text.secondary">اختر الشعبة ثم المادة لعرض دوراتك، أو ابحث مباشرة.</Typography></Box>
        <Button variant="contained" startIcon={<Add />} onClick={() => setForm({ course: null })} sx={{ height: 48 }}>إنشاء دورة</Button>
      </Box>

      {/* شريط البحث + زر "عرض كل الدورات" */}
      {!!data?.length && (
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <TextField
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="ابحث بالاسم / الشعبة / المادة..."
            sx={{ flex: 1, minWidth: 240 }}
            InputProps={{
              startAdornment: <InputAdornment position="start"><Search fontSize="small" color="action" /></InputAdornment>,
              endAdornment: q ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setQ('')} aria-label="مسح البحث"><Clear fontSize="small" /></IconButton>
                </InputAdornment>
              ) : null,
            }}
          />
          <Button
            variant={showAll ? 'contained' : 'outlined'}
            sx={{ ...selBtn(showAll), flex: 'none' }}
            disabled={searching}
            onClick={() => setShowAll(s => !s)}
          >
            {showAll ? 'عرض حسب الشعبة/المادة' : 'عرض كل الدورات'}
          </Button>
        </Box>
      )}

      {err && <Alert severity="error">{err}</Alert>}

      {data === null && !err && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 2.5 }}>
          {[0, 1, 2].map(i => <Skeleton key={i} variant="rounded" height={420} sx={{ borderRadius: '28px' }} />)}
        </Box>)}

      {data && !data.length && (
        <Paper sx={{ p: 4, textAlign: 'center', borderRadius: '28px', boxShadow: 'none' }}>
          <Typography color="text.secondary" mb={2}>لا توجد دورات بعد. ابدأ بإنشاء دورتك الأولى.</Typography>
          <Button variant="contained" startIcon={<Add />} onClick={() => setForm({ course: null })}>إنشاء دورة</Button>
        </Paper>)}

      {/* وضع البحث أو "عرض كل الدورات" : شبكة مسطّحة بدون أزرار الشعبة/المادة */}
      {!!data?.length && (searching || showAll) && (
        <>
          {!visibleCourses.length && (
            <Paper sx={{ p: 3, textAlign: 'center', borderRadius: '28px', boxShadow: 'none' }}>
              <Typography color="text.secondary">{searching ? 'لا توجد نتائج مطابقة لبحثك.' : 'لا توجد دورات.'}</Typography>
            </Paper>)}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 2.5 }}>
            {visibleCourses.map(c => (
              <CourseCard key={c.id} c={c}
                onOpen={() => nav(`/courses/${c.id}`, { state: { course: c } })}
                onEdit={() => setForm({ course: c })} onDelete={() => setDel(c)} />))}
          </Box>
        </>)}

      {/* الوضع الطبيعي : تصفية عبر الشعبة ثم المادة (فقط عندما لا يوجد بحث ولا "عرض الكل") */}
      {!!data?.length && !searching && !showAll && (
        <>
          {/* 1) filières */}
          <Box><Typography variant="body2" color="text.secondary" fontWeight={600} mb={1}>الشعبة</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {data.map(x => <Button key={x.filierId} variant={x.filierId === filier?.filierId ? 'contained' : 'outlined'} sx={selBtn(x.filierId === filier?.filierId)} onClick={() => pickFilier(x.filierId)}>{x.filierName}</Button>)}
            </Box></Box>
          {/* 2) modules de la filière choisie */}
          <Box><Typography variant="body2" color="text.secondary" fontWeight={600} mb={1}>المادة</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {modules.map(m => <Button key={m.moduleId} variant={m.moduleId === mod?.moduleId ? 'contained' : 'outlined'} sx={selBtn(m.moduleId === mod?.moduleId)} onClick={() => setSelM(m.moduleId)}>{m.moduleName}</Button>)}
              {!modules.length && <Typography color="text.secondary">لا توجد مواد في هذه الشعبة.</Typography>}
            </Box></Box>
          {/* 3) cours du module choisi */}
          {mod && !courses.length && <Paper sx={{ p: 3, textAlign: 'center', borderRadius: '28px', boxShadow: 'none' }}><Typography color="text.secondary">لا توجد دورات في هذه المادة.</Typography></Paper>}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 2.5 }}>
            {courses.map(c => (
              <CourseCard key={c.id} c={c}
                onOpen={() => nav(`/courses/${c.id}`, { state: { course: c } })}
                onEdit={() => setForm({ course: c })} onDelete={() => setDel(c)} />))}
          </Box>
        </>)}

      {form && <CourseFormDialog course={form.course} matieres={matieres} onClose={() => setForm(null)} onSaved={onSaved} />}
      {del && <Confirm text={`حذف الدورة «${del.title}» ؟`} onYes={doDelete} onClose={() => setDel(null)} />}
    </Box>
  );
}