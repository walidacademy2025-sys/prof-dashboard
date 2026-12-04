// SourcesSection.jsx
import { useEffect, useState } from 'react';
import { Box, Typography, Button, Paper, Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, MenuItem, Alert } from '@mui/material';
import { Add, EditOutlined, DeleteOutline, CloudUpload, OpenInNew } from '@mui/icons-material';
import { api, errMsg, mediaUrl } from './api';
import { useApp } from './ctx';
import { Confirm } from './ui';
import { Fld } from './ui';
// ============================================================================
// SOURCES
// ============================================================================
const SOURCE_TYPES = [
  { value: 'pdf', label: 'PDF', icon: 'fa-regular fa-file-pdf' },
  { value: 'video', label: 'فيديو', icon: 'fa-regular fa-circle-play' },
  { value: 'ressource', label: 'موارد', icon: 'fa-solid fa-paperclip' },
];
const sourceIcon = t => SOURCE_TYPES.find(x => x.value === t)?.icon || 'fa-regular fa-file';
function SourceFormDialog({ courseId, source, onClose, onSaved }) {
  const { notify } = useApp();
  const edit = !!source;
  
  const [f, setF] = useState({
    type: source?.type ?? 'pdf', // Par défaut PDF
    name: source?.name ?? '',
    url: source?.url ?? '',
  });
  
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  
  const set = k => e => {
    const val = e.target.value;
    if (k === 'type') {
      // Dès qu'on change le type, on efface le fichier et l'url
      setFile(null);
      setF(prev => ({ ...prev, type: val, url: '' }));
    } else {
      setF(prev => ({ ...prev, [k]: val }));
    }
  };

  // RÈGLES :
  // video -> Lien
  // pdf -> Fichier
  // ressource -> Lien
  const isVideo = f.type === 'video';
  const isPdf = f.type === 'pdf';
  const isRessource = f.type === 'ressource';
  const isUrl = isVideo || isRessource; 

  const submit = async e => {
    e.preventDefault();
    if (!f.name.trim()) return notify('أدخل الاسم', 'error');
    
    if (isUrl && !f.url.trim()) return notify('أدخل الرابط', 'error');
    if (isPdf && !file && !edit) return notify('اختر ملفًا', 'error');
    
    const hasOldFile = source?.url && source.url.trim() !== '';
    const isBuggyUpdate = edit && isPdf && !hasOldFile && file;

    try {
      setBusy(true);

      if (isBuggyUpdate) {
        await api.delete(`/courses/sources/${source.id}`);
        const fdCreate = new FormData();
        fdCreate.append('course_id', String(courseId));
        fdCreate.append('type', source.type); 
        fdCreate.append('name', f.name.trim());
        fdCreate.append('file', file);
        await api.post('/courses/sources', fdCreate);
      } else {
        const fd = new FormData();
        fd.append('course_id', String(courseId));
        fd.append('type', f.type);
        fd.append('name', f.name.trim());
        if (edit) fd.append('source_id', String(source.id));
        
        if (isUrl) {
          fd.append('url', f.url.trim());
        } else if (isPdf && file) {
          fd.append('file', file);
        }
        
        await api.post(edit ? '/courses/sources/update' : '/courses/sources', fd);
      }

      notify(edit ? 'تم التحديث' : 'تم الإنشاء');
      onSaved();
    } catch (err) {
      console.error(err);
      notify(errMsg(err), 'error');
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="sm" PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle fontWeight={700}>{edit ? 'تعديل المصدر' : 'إضافة مصدر'}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        
        {/* CHOIX DU TYPE */}
        <Fld label="النوع *" select value={f.type} onChange={set('type')} disabled={edit}>
          {SOURCE_TYPES.map(t => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
        </Fld>

        {/* NOM */}
        <Fld label="الاسم *" value={f.name} onChange={set('name')} />
        
        {/* SI C'EST UNE VIDÉO OU RESSOURCE -> ON AFFICHE QUE L'URL */}
        {isUrl && (
          <Fld 
            label="الرابط *" 
            value={f.url} 
            onChange={set('url')} 
            placeholder="https://..." 
          />
        )}

        {/* SI C'EST UN PDF -> ON AFFICHE QUE LE FICHIER */}
        {isPdf && (
          <Button component="label" variant="outlined" color="inherit" startIcon={<CloudUpload />}>
            {file ? file.name : edit ? 'اختيار ملف بديل' : 'اختيار ملف *'}
            <input hidden type="file" onChange={e => setFile(e.target.files?.[0] || null)} />
          </Button>
        )}

      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}>
        <Button variant="outlined" color="inherit" disabled={busy} onClick={onClose}>إلغاء</Button>
        <Button type="submit" variant="contained" disabled={busy}>
          {busy ? '...' : edit ? 'حفظ' : 'إنشاء'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}