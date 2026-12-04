import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  Box, Typography, Button, Paper, Chip, Skeleton, Alert, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
  Tabs, Tab, ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import {
  ArrowForward, EditOutlined, DeleteOutline, Add, CloudUpload,
  OpenInNew, PhotoCamera, WarningAmber, InsertLink, AttachFile,
} from '@mui/icons-material';
import { api, unwrap, errMsg, mediaUrl } from '../api';
import { useApp } from '../ctx';
import { Confirm, Fld } from '../ui';
import { CourseFormDialog, CourseCounts, MiniStat, fmtMoney, useMatieres, isFree } from '../Courseform';
import { flattenCourses, loadMyCourses } from '../myCourses';

// ============================================================================
// SOURCES
// ============================================================================
const SOURCE_TYPES = [
  { value: 'pdf', label: 'PDF', icon: 'fa-regular fa-file-pdf' },
  { value: 'video', label: 'فيديو', icon: 'fa-regular fa-circle-play' },
  { value: 'ressource', label: 'موارد', icon: 'fa-solid fa-paperclip' },
];
const sourceIcon = t => SOURCE_TYPES.find(x => x.value === t)?.icon || 'fa-regular fa-file';

function SourceFormDialog({ courseId, source, onClose, onSaved, lockType }) {
  const { notify } = useApp();
  const edit = !!source;
  // lockType : quand on ajoute depuis l'onglet PDF / فيديو / موارد, le type est déjà déterminé par l'onglet
  const [f, setF] = useState({
    type: source?.type ?? lockType ?? 'pdf',
    name: source?.name ?? '',
    url: source?.url ?? '',
  });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  // لنوع "موارد" فقط : هل نضع رابطًا أو نرفع ملفًا ؟ (نخمّن القيمة الابتدائية من المصدر الحالي عند التعديل)
  const [resMode, setResMode] = useState(() => (source?.type === 'ressource' && !source?.url ? 'file' : 'url'));

  const set = k => e => {
    const val = e.target.value;
    if (k === 'type') {
      setFile(null);
      setF(prev => ({ ...prev, type: val, url: '' }));
      if (val === 'ressource') setResMode('url');
    } else {
      setF(prev => ({ ...prev, [k]: val }));
    }
  };

  const isVideo = f.type === 'video';
  const isPdf = f.type === 'pdf';
  const isRessource = f.type === 'ressource';
  // video -> رابط فقط | pdf -> ملف فقط | ressource -> رابط أو ملف (حسب resMode)
  const showUrl = isVideo || (isRessource && resMode === 'url');
  const showFile = isPdf || (isRessource && resMode === 'file');

  const submit = async e => {
    e.preventDefault();
    if (!f.name.trim()) return notify('أدخل اسم المصدر', 'error');
    if (showUrl && !f.url.trim()) return notify('أدخل الرابط', 'error');
    if (showFile && !file && !edit) return notify('اختر ملفًا', 'error');

    const hasOldFile = source?.url && source.url.trim() !== '';
    const isBuggyUpdate = edit && showFile && !hasOldFile && file;

    try {
      setBusy(true);

      if (isBuggyUpdate) {
        await api.delete(`/courses/sources/${source.id}`);
        const fdCreate = new FormData();
        fdCreate.append('course_id', String(courseId));
        fdCreate.append('type', f.type);
        fdCreate.append('name', f.name.trim());
        fdCreate.append('file', file);
        await api.post('/courses/sources', fdCreate);
      } else {
        const fd = new FormData();
        fd.append('course_id', String(courseId));
        fd.append('type', f.type);
        fd.append('name', f.name.trim());
        if (edit) fd.append('source_id', String(source.id));

        if (showUrl) {
          fd.append('url', f.url.trim());
        } else if (showFile && file) {
          fd.append('file', file);
        }

        await api.post(edit ? '/courses/sources/update' : '/courses/sources', fd);
      }

      notify(edit ? 'تم تحديث المصدر' : 'تم إنشاء المصدر');
      onSaved();
    } catch (err) {
      console.error('❌ Erreur complète :', err.response?.data);
      notify(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="sm" PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle fontWeight={700}>{edit ? 'تعديل المصدر' : 'إضافة مصدر'}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>

        {!lockType && (
          <Fld label="النوع *" select value={f.type} onChange={set('type')} disabled={edit}>
            {SOURCE_TYPES.map(t => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
          </Fld>
        )}

        <Fld label="الاسم *" value={f.name} onChange={set('name')} />

        {isRessource && (
          <ToggleButtonGroup
            exclusive fullWidth color="primary" size="small"
            value={resMode}
            onChange={(e, val) => {
              if (!val) return;
              setResMode(val);
              setFile(null);
              setF(prev => ({ ...prev, url: '' }));
            }}
          >
            <ToggleButton value="url"><InsertLink fontSize="small" sx={{ ml: 1 }} /> رابط</ToggleButton>
            <ToggleButton value="file"><AttachFile fontSize="small" sx={{ ml: 1 }} /> ملف</ToggleButton>
          </ToggleButtonGroup>
        )}

        {showUrl && (
          <Fld
            label="الرابط *"
            value={f.url}
            onChange={set('url')}
            placeholder="https://..."
          />
        )}

        {showFile && (
          <Button component="label" variant="outlined" color="inherit" startIcon={<CloudUpload />}>
            {file ? file.name : edit ? 'اختيار ملف بديل' : 'اختيار ملف *'}
            <input hidden type="file" onChange={e => setFile(e.target.files?.[0] || null)} />
          </Button>
        )}

      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}>
        <Button variant="outlined" color="inherit" disabled={busy} onClick={onClose}>إلغاء</Button>
        <Button type="submit" variant="contained" disabled={busy}>{busy ? '...' : edit ? 'حفظ' : 'إنشاء'}</Button>
      </DialogActions>
    </Dialog>
  );
}

// libellés spécifiques quand la section est filtrée par type (onglets PDF / فيديو / موارد)
const TYPE_TITLE = { pdf: 'PDF', video: 'فيديو', ressource: 'موارد' };
const TYPE_ADD_LABEL = { pdf: 'إضافة PDF', video: 'إضافة فيديو', ressource: 'إضافة مورد' };
const TYPE_EMPTY_LABEL = { pdf: 'لا توجد ملفات PDF بعد.', video: 'لا توجد فيديوهات بعد.', ressource: 'لا توجد موارد بعد.' };

function SourcesSection({ courseId, sources, onChange, embedded, type }) {
  const { notify } = useApp();
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);

  // si `type` est fourni (onglet PDF / فيديو / موارد), on n'affiche/ajoute que ce type
  const list = type ? (sources || []).filter(s => s.type === type) : sources;

  const doDelete = async () => {
    const s = del; setDel(null);
    try { await api.delete(`/courses/sources/${s.id}`); notify('تم حذف المصدر'); onChange(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };

  // dans la page (hors onglet) la section est une carte Paper ; dans l'onglet elle n'est qu'un Box (le Paper de l'onglet suffit)
  const Wrapper = embedded ? Box : Paper;
  const wrapperSx = embedded
    ? { display: 'grid', gap: 2 }
    : { p: { xs: 2.5, sm: 3 }, borderRadius: '28px', boxShadow: 'none', display: 'grid', gap: 2 };

  return (
    <Wrapper sx={wrapperSx}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        {!embedded && <Typography variant="h6" fontWeight={800}>{type ? TYPE_TITLE[type] : 'المصادر'}</Typography>}
        <Button startIcon={<Add />} variant="contained" onClick={() => setForm({ source: null })} sx={{ ml: embedded ? 'auto' : 0 }}>
          {type ? TYPE_ADD_LABEL[type] : 'إضافة مصدر'}
        </Button>
      </Box>
      {!list?.length && <Typography color="text.secondary">{type ? TYPE_EMPTY_LABEL[type] : 'لا توجد مصادر بعد.'}</Typography>}
      {list?.map(s => (
        <Box key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '16px' }}>
          <i className={sourceIcon(s.type)} aria-hidden="true" style={{ fontSize: 18 }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography fontWeight={700} noWrap>{s.name}</Typography>
            <Chip size="small" label={SOURCE_TYPES.find(t => t.value === s.type)?.label || s.type} sx={{ mt: 0.5 }} />
          </Box>
          {s.url && <IconButton size="small" href={s.url} target="_blank" rel="noopener"><OpenInNew fontSize="small" /></IconButton>}
          <IconButton size="small" onClick={() => setForm({ source: s })} aria-label="تعديل"><EditOutlined fontSize="small" /></IconButton>
          <IconButton size="small" color="error" onClick={() => setDel(s)} aria-label="حذف"><DeleteOutline fontSize="small" /></IconButton>
        </Box>
      ))}
      {form && (
        <SourceFormDialog
          courseId={courseId} source={form.source} lockType={form.source ? undefined : type}
          onClose={() => setForm(null)} onSaved={() => { setForm(null); onChange(); }}
        />)}
      {del && <Confirm text={`حذف المصدر «${del.name}» ؟`} onYes={doDelete} onClose={() => setDel(null)} />}
    </Wrapper>
  );
}

// ============================================================================
// QCM
// ============================================================================
function QcmJsonDialog({ courseId, initial, mode, onClose, onSaved }) {
  const { notify } = useApp();
  const [text, setText] = useState(initial ?? JSON.stringify({ course_id: courseId, qcms: [] }, null, 2));
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    let body;
    try { body = JSON.parse(text); } catch { return notify('JSON غير صالح', 'error'); }
    body.course_id = Number(courseId);
    try {
      setBusy(true);
      if (mode === 'create') await api.post('/courses/qcms/many', body);
      else await api.put('/courses/qcms/many', body);
      notify(mode === 'create' ? 'تم إضافة QCM' : 'تم تحديث QCM');
      onSaved();
    } catch (err) { notify(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  // 🎯 Exemple JSON pour aider le professeur.
  // - mode "create" : un exemple simple, tout en action "create".
  // - mode "update" : un exemple complet qui montre les 4 actions possibles
  //   (create / update / delete / skip) aux 3 niveaux : QCM, question, réponse.
  const loadExample = () => {
    if (mode === 'create') {
      const example = {
        course_id: Number(courseId),
        qcms: [
          {
            action: 'create',
            title: 'Cell biology',
            questions: [
              {
                action: 'create',
                title: 'Which structure contains genetic material?',
                mutilple: false,
                require_image: false,
                image: '',
                responses: [
                  { action: 'create', title: 'Nucleus', correct: true },
                  { action: 'create', title: 'Ribosome', correct: false },
                ],
              },
            ],
          },
        ],
      };
      setText(JSON.stringify(example, null, 2));
      return;
    }

    // mode === 'update' : exemple avec les 4 actions ensemble
    // - action "update" : on modifie un élément existant (il faut son id).
    // - action "create"  : on ajoute un nouvel élément à l'intérieur d'un QCM existant (pas d'id).
    // - action "delete"  : on supprime un élément existant (il faut son id, le reste des champs est inutile).
    // - action "skip"    : on laisse l'élément tel quel, sans le modifier (il faut son id).
    const example = {
      course_id: Number(courseId),
      qcms: [
        {
          action: 'update',
          id: 1,
          title: 'Cell biology (titre mis à jour)',
          questions: [
            {
              // on met à jour cette question et on gère ses réponses une par une
              action: 'update',
              id: 1,
              title: 'Which structure contains genetic material?',
              mutilple: false,
              require_image: false,
              image: '',
              responses: [
                { action: 'update', id: 1, title: 'Nucleus', correct: true },   // modifiée
                { action: 'delete', id: 2 },                                    // supprimée
                { action: 'create', title: 'Mitochondria', correct: false },    // ajoutée
              ],
            },
            {
              // nouvelle question ajoutée à ce QCM existant
              action: 'create',
              title: 'New question added',
              mutilple: false,
              require_image: false,
              image: '',
              responses: [
                { action: 'create', title: 'Answer A', correct: true },
                { action: 'create', title: 'Answer B', correct: false },
              ],
            },
            { action: 'delete', id: 5 }, // question existante supprimée
            { action: 'skip', id: 7 },   // question existante laissée sans changement
          ],
        },
        { action: 'delete', id: 2 }, // QCM entier supprimé
        { action: 'skip', id: 3 },   // QCM entier laissé sans changement
      ],
    };
    setText(JSON.stringify(example, null, 2));
  };

  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="md" PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle fontWeight={700}>{mode === 'create' ? 'إضافة QCM (JSON)' : 'تعديل QCM (JSON)'}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <Alert severity="info" action={
          <Button color="inherit" size="small" onClick={loadExample}>
            تحميل مثال
          </Button>
        }>
          {mode === 'create'
            ? 'الصق هيكل JSON لإضافة QCM جديد. يمكنك استخدام الزر لرؤية مثال.'
            : 'استخدم action: update / create / delete / skip على كل QCM / سؤال / إجابة. أو استخدم الزر لرؤية مثال.'}
        </Alert>
        <TextField
          multiline minRows={14} value={text} onChange={e => setText(e.target.value)}
          dir="ltr"
          InputProps={{ sx: { fontFamily: 'monospace', fontSize: 13, direction: 'ltr', textAlign: 'left' } }}
          inputProps={{ dir: 'ltr', style: { direction: 'ltr', textAlign: 'left' } }}
        />
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}>
        <Button variant="outlined" color="inherit" disabled={busy} onClick={onClose}>إلغاء</Button>
        <Button type="submit" variant="contained" disabled={busy}>{busy ? '...' : 'حفظ'}</Button>
      </DialogActions>
    </Dialog>
  );
}
function QuestionImageButton({ question, onUploaded }) {
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);
  const upload = async file => {
    if (!file) return;
    const fd = new FormData();
    fd.append('question_id', String(question.id));
    fd.append('image', file);
    try { setBusy(true); await api.post('/courses/question/image', fd); notify('تم رفع الصورة'); onUploaded(); }
    catch (e) { notify(errMsg(e), 'error'); } finally { setBusy(false); }
  };
  return (
    <Button component="label" size="small" startIcon={<PhotoCamera />} disabled={busy} sx={{ flex: 'none' }}>
      {question.image ? 'تغيير الصورة' : 'إضافة صورة'}
      <input hidden type="file" accept="image/*" onChange={e => upload(e.target.files?.[0])} />
    </Button>
  );
}

function QcmSection({ courseId, qcms, onChange, embedded }) {
  const { notify } = useApp();
  const [form, setForm] = useState(null);
  const [delQcm, setDelQcm] = useState(null);
  const [delQuestion, setDelQuestion] = useState(null);
  const [delResponse, setDelResponse] = useState(null);

  const doDeleteQcm = async () => {
    const q = delQcm; setDelQcm(null);
    try { await api.delete(`/courses/qcm/${q.id}`); notify('تم حذف QCM'); onChange(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };
  const doDeleteQuestion = async () => {
    const q = delQuestion; setDelQuestion(null);
    try { await api.delete(`/courses/question/${q.id}`); notify('تم حذف السؤال'); onChange(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };
  const doDeleteResponse = async () => {
    const r = delResponse; setDelResponse(null);
    try { await api.delete(`/courses/response/${r.id}`); notify('تم حذف الإجابة'); onChange(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };

  const buildUpdateJson = () => JSON.stringify({
    course_id: Number(courseId),
    qcms: (qcms || []).map(q => ({
      action: 'update', id: q.id, title: q.title,
      questions: (q.questions || []).map(qu => ({
        action: 'update', id: qu.id, title: qu.title, mutilple: qu.mutilple,
        require_image: qu.require_image, image: qu.image || '',
        responses: (qu.reponses || qu.responses || []).map(r => ({
          action: 'update', id: r.id, title: r.title, correct: r.correct,
        })),
      })),
    })),
  }, null, 2);

  const Wrapper = embedded ? Box : Paper;
  const wrapperSx = embedded
    ? { display: 'grid', gap: 2 }
    : { p: { xs: 2.5, sm: 3 }, borderRadius: '28px', boxShadow: 'none', display: 'grid', gap: 2 };

  return (
    <Wrapper sx={wrapperSx}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        {!embedded && <Typography variant="h6" fontWeight={800}>QCM</Typography>}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', ml: embedded ? 'auto' : 0 }}>
          <Button startIcon={<Add />} variant="contained" onClick={() => setForm({ mode: 'create' })}>إضافة QCM</Button>
          {!!qcms?.length && (
            <Button startIcon={<EditOutlined />} variant="outlined" onClick={() => setForm({ mode: 'update', initial: buildUpdateJson() })}>
              تعديل (JSON)
            </Button>)}
        </Box>
      </Box>

      {!qcms?.length && <Typography color="text.secondary">لا توجد QCM بعد.</Typography>}

      {qcms?.map(q => (
        <Box key={q.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '20px', p: 2, display: 'grid', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography fontWeight={800} sx={{ flex: 1 }}>{q.title}</Typography>
            <IconButton size="small" color="error" onClick={() => setDelQcm(q)} aria-label="حذف QCM"><DeleteOutline fontSize="small" /></IconButton>
          </Box>

          {q.questions?.map(qu => (
            <Box key={qu.id} sx={{ p: 1.5, borderRadius: '14px', bgcolor: 'action.hover', display: 'grid', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                {qu.image && (
                  <Box component="img" src={mediaUrl(qu.image)} alt=""
                    sx={{ width: 56, height: 56, objectFit: 'cover', borderRadius: '10px', border: 1, borderColor: 'divider', flex: 'none' }} />
                )}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography fontWeight={700}>{qu.title}</Typography>
                  <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
                    {qu.mutilple && <Chip size="small" label="اختيار متعدد" />}
                    {qu.image && <Chip size="small" color="success" label="صورة مرفقة" />}
                  </Box>
                  {qu.require_image && !qu.image && (
                    <Typography variant="caption" color="error" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                      <WarningAmber fontSize="inherit" /> يجب إضافة صورة لهذا السؤال
                    </Typography>)}
                </Box>
                <QuestionImageButton question={qu} onUploaded={onChange} />
                <IconButton size="small" color="error" onClick={() => setDelQuestion(qu)} aria-label="حذف السؤال">
                  <DeleteOutline fontSize="small" />
                </IconButton>
              </Box>

              {(qu.reponses || qu.responses || []).map(r => (
                <Box key={r.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 2 }}>
                  <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: r.correct ? 'success.main' : 'text.disabled', flex: 'none' }} />
                  <Typography sx={{ flex: 1, color: r.correct ? 'success.dark' : 'text.secondary' }}>{r.title}</Typography>
                  <IconButton size="small" color="error" onClick={() => setDelResponse(r)} aria-label="حذف الإجابة">
                    <DeleteOutline sx={{ fontSize: 14 }} />
                  </IconButton>
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      ))}

      {form && (
        <QcmJsonDialog
          courseId={courseId} mode={form.mode} initial={form.initial}
          onClose={() => setForm(null)}
          onSaved={() => { setForm(null); onChange(); }}
        />)}
      {delQcm && <Confirm text={`حذف QCM «${delQcm.title}» ؟`} onYes={doDeleteQcm} onClose={() => setDelQcm(null)} />}
      {delQuestion && <Confirm text={`حذف السؤال «${delQuestion.title}» ؟`} onYes={doDeleteQuestion} onClose={() => setDelQuestion(null)} />}
      {delResponse && <Confirm text={`حذف الإجابة «${delResponse.title}» ؟`} onYes={doDeleteResponse} onClose={() => setDelResponse(null)} />}
    </Wrapper>
  );
}

// ============================================================================
// PAGE
// ============================================================================
export default function CourseDetails() {
  const { id } = useParams(); const nav = useNavigate(); const { state } = useLocation(); const { notify } = useApp();
  const { matieres } = useMatieres();
  const [c, setC] = useState(state?.course || null);
  const [sources, setSources] = useState([]);
  const [qcms, setQcms] = useState([]);
  const [err, setErr] = useState(null);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [tab, setTab] = useState(0); // 0 = المصادر (resources) | 1 = QCM

  const load = useCallback(async () => {
    try {
      // GET /courses/:id ne renvoie pas `free` : on le complète avec GET /courses/me (source du statut gratuit/payant)
      const [r, mine] = await Promise.all([
        api.get(`/courses/${id}`),
        loadMyCourses(true).then(d => flattenCourses(d)).catch(() => []),
      ]);
      const raw = unwrap(r);
      const d = raw?.course ?? (Array.isArray(raw) ? raw[0] : raw);
      if (!d || typeof d !== 'object') return;
      const fromList = mine.find(x => String(x.id) === String(d.id ?? id)) ?? {};

      setC(prev => ({ ...(prev || {}), ...fromList, ...d, free: fromList.free ?? d.free ?? prev?.free }));

      const merged = [
        ...(Array.isArray(d.pdf) ? d.pdf : []),
        ...(Array.isArray(d.video) ? d.video : []),
        ...(Array.isArray(d.ressource) ? d.ressource : []),
        ...(Array.isArray(d.resource) ? d.resource : []),
      ];
      const seen = new Set();
      setSources(merged.filter(s => {
        if (!s || seen.has(s.id)) return false;
        seen.add(s.id);
        return true;
      }));

      setQcms(Array.isArray(d.qcm) ? d.qcm : []);

      setErr(null);
    } catch (e) {
      if (!state?.course) setErr(errMsg(e));
    }
  }, [id]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);

  const doDelete = async () => {
    setDel(false);
    try { await api.delete(`/courses/${id}`); notify('تم حذف الدورة'); nav('/courses', { replace: true }); }
    catch (e) { notify(errMsg(e), 'error'); }
  };

  const back = <Button startIcon={<ArrowForward />} color="inherit" onClick={() => nav('/courses')} sx={{ justifySelf: 'start' }}>العودة إلى الدورات</Button>;
  if (!c) return <Box sx={{ display: 'grid', gap: 2 }}>{back}{err ? <Alert severity="error">{err}</Alert> : <Skeleton variant="rounded" height={320} sx={{ borderRadius: '28px' }} />}</Box>;

  const img = mediaUrl(c.image); const m = c.matier;
  const free = isFree(c);

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      {back}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '340px 1fr' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ aspectRatio: '1 / 1', borderRadius: '28px', overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: 'primary.light', display: 'grid', placeItems: 'center', color: 'primary.main' }}>
          {img ? <Box component="img" src={img} alt={c.title} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <i className="fa-regular fa-image" aria-hidden="true" style={{ fontSize: 56 }} />}
        </Box>

        <Paper sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: '28px', boxShadow: 'none', display: 'grid', gap: 2 }}>
          <Typography variant="h4" fontWeight={800} lineHeight={1.4}>{c.title}</Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {[m?.matier, m?.filier, m?.niveau].filter(Boolean).map(t => <Chip key={t} label={t} sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 700 }} />)}
            {free && <Chip color="success" label="مجانية" />}
          </Box>
          <Typography sx={{ fontWeight: 800, fontSize: 24 }}>{free ? 'مجاني' : fmtMoney(c.price)}</Typography>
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

      <Paper sx={{ borderRadius: '28px', boxShadow: 'none', overflow: 'hidden' }}>
        {/* نفس ترتيب التبويبات في تطبيق الطالب : PDF / فيديو / QCM / موارد */}
        <Tabs
          value={tab}
          onChange={(e, v) => setTab(v)}
          variant="fullWidth"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="PDF" />
          <Tab label="فيديو" />
          <Tab label="QCM" />
          <Tab label="موارد" />
        </Tabs>
        <Box sx={{ p: { xs: 2.5, sm: 3 } }}>
          {tab === 0 && <SourcesSection courseId={c.id} sources={sources} onChange={load} embedded type="pdf" />}
          {tab === 1 && <SourcesSection courseId={c.id} sources={sources} onChange={load} embedded type="video" />}
          {tab === 2 && <QcmSection courseId={c.id} qcms={qcms} onChange={load} embedded />}
          {tab === 3 && <SourcesSection courseId={c.id} sources={sources} onChange={load} embedded type="ressource" />}
        </Box>
      </Paper>

      {edit && <CourseFormDialog course={c} matieres={matieres} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} />}
      {del && <Confirm text={`حذف الدورة «${c.title}» ؟`} onYes={doDelete} onClose={() => setDel(false)} />}
    </Box>
  );
}