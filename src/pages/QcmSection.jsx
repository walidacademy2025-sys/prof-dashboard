// QcmSection.jsx
import { useState } from 'react';
import { Box, Typography, Button, Paper, Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Alert } from '@mui/material';
import { Add, EditOutlined, DeleteOutline, PhotoCamera, WarningAmber } from '@mui/icons-material';
import { api, errMsg, mediaUrl } from './api';
import { useApp } from './ctx';
import { Confirm } from './ui';

const EMPTY_JSON = JSON.stringify({
  course_id: 0,
  qcms: [{ title: '', questions: [{ title: '', mutilple: false, require_image: false, image: '', responses: [{ title: '', correct: true }] }] }],
}, null, 2);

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

  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="md" PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle>{mode === 'create' ? 'إضافة QCM (JSON)' : 'تعديل QCM (JSON)'}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <Alert severity="info">الصق هيكل JSOn.</Alert>
        <TextField multiline minRows={14} value={text} onChange={e => setText(e.target.value)}
          InputProps={{ sx: { fontFamily: 'monospace', fontSize: 13 } }} />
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
    <Button component="label" size="small" startIcon={<PhotoCamera />} disabled={busy}>
      {question.image ? 'تغيير الصورة' : 'إضافة صورة'}
      <input hidden type="file" accept="image/*" onChange={e => upload(e.target.files?.[0])} />
    </Button>
  );
}

export default function QcmSection({ courseId, qcms, onChange }) {
  const { notify } = useApp();
  const [form, setForm] = useState(null); // { mode, initial }
  const [delQcm, setDelQcm] = useState(null);

  const doDeleteQcm = async () => {
    const q = delQcm; setDelQcm(null);
    try { await api.delete(`/courses/qcm/${q.id}`); notify('تم حذف QCM'); onChange(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };
  const doDeleteQuestion = async (questionId) => {
    if (!confirm('حذف السؤال؟')) return;
    try { await api.delete(`/courses/question/${questionId}`); notify('تم حذف السؤال'); onChange(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };
  const doDeleteResponse = async (responseId) => {
    if (!confirm('حذف الإجابة؟')) return;
    try { await api.delete(`/courses/response/${responseId}`); notify('تم حذف الإجابة'); onChange(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };

  // JSON d'update : on pré-remplit avec les QCM actuels en mode "update"/"skip"
  const buildUpdateJson = () => JSON.stringify({
    course_id: Number(courseId),
    qcms: (qcms || []).map(q => ({
      action: 'update', id: q.id, title: q.title,
      questions: (q.questions || []).map(qu => ({
        action: 'update', id: qu.id, title: qu.title, mutilple: qu.mutilple, require_image: qu.require_image, image: qu.image || '',
        responses: (qu.reponses || []).map(r => ({ action: 'update', id: r.id, title: r.title, correct: r.correct })),
      })),
    })),
  }, null, 2);

  return (
    <Paper sx={{ p: 3, borderRadius: '28px', boxShadow: 'none', display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h6" fontWeight={800}>QCM</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button startIcon={<Add />} variant="contained" onClick={() => setForm({ mode: 'create' })}>إضافة QCM</Button>
          {!!qcms?.length && <Button startIcon={<EditOutlined />} variant="outlined" onClick={() => setForm({ mode: 'update', initial: buildUpdateJson() })}>تعديل (JSON)</Button>}
        </Box>
      </Box>

      {!qcms?.length && <Typography color="text.secondary">لا توجد QCM بعد.</Typography>}

      {qcms?.map(q => (
        <Box key={q.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '20px', p: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography fontWeight={800} sx={{ flex: 1 }}>{q.title}</Typography>
            <IconButton size="small" color="error" onClick={() => setDelQcm(q)}><DeleteOutline fontSize="small" /></IconButton>
          </Box>

          {q.questions?.map(qu => (
            <Box key={qu.id} sx={{ mt: 1.5, p: 1.5, borderRadius: '14px', bgcolor: 'action.hover' }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography fontWeight={700}>{qu.title}</Typography>
                  {qu.mutilple && <Chip size="small" label="اختيار متعدد" />}
                  {qu.require_image && !qu.image && (
                    <Typography variant="caption" color="error" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                      <WarningAmber fontSize="inherit" /> يجب إضافة صورة لهذا السؤال
                    </Typography>
                  )}
                </Box>
                <QuestionImageButton question={qu} onUploaded={onChange} />
                <IconButton size="small" color="error" onClick={() => doDeleteQuestion(qu.id)}><DeleteOutline fontSize="small" /></IconButton>
              </Box>
              <Box sx={{ mt: 1, pl: 2, display: 'grid', gap: 0.5 }}>
                {qu.reponses?.map(r => (
                  <Box key={r.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: r.correct ? 'success.main' : 'text.disabled' }} />
                    <Typography sx={{ flex: 1, color: r.correct ? 'success.dark' : 'text.secondary' }}>{r.title}</Typography>
                    <IconButton size="small" color="error" onClick={() => doDeleteResponse(r.id)}><DeleteOutline sx={{ fontSize: 14 }} /></IconButton>
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      ))}

      {form && <QcmJsonDialog courseId={courseId} mode={form.mode} initial={form.initial} onClose={() => setForm(null)} onSaved={() => { setForm(null); onChange(); }} />}
      {delQcm && <Confirm text={`حذف QCM «${delQcm.title}» ؟`} onYes={doDeleteQcm} onClose={() => setDelQcm(null)} />}
    </Paper>
  );
}