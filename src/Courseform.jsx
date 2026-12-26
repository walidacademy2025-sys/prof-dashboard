import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  MenuItem,
  Switch,
  FormControlLabel,
  Alert,
} from "@mui/material";
import { PhotoCamera } from "@mui/icons-material";
import {
  api,
  errMsg,
  findMatieres,
  mediaUrl,
  fetchStats,
  peekStats,
} from "./api";
import { useApp } from "./ctx";
import { Fld } from "./ui";

// Les matières viennent de GET /teachers/statistique (cache partagé avec Home : une seule requête).
const matieresFrom = (r) => (r ? findMatieres(r.data) : []);
export function useMatieres() {
  const [matieres, setMatieres] = useState(() => matieresFrom(peekStats()));
  const [loading, setLoading] = useState(() => !peekStats());
  useEffect(() => {
    let alive = true;
    fetchStats()
      .then((r) => {
        if (alive) setMatieres(matieresFrom(r));
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  return { matieres, loading };
}
export const matierLabel = (m) =>
  [m.matier, m.filier, m.niveau].filter(Boolean).join(" • ");

export const fmtMoney = (v) =>
  Number.isNaN(Number(v))
    ? String(v ?? "—")
    : `${Number(v).toLocaleString("en-US")} دج`;
const COUNTS = [
  ["pdf", "PDF", "fa-regular fa-file-pdf"],
  ["video", "فيديو", "fa-regular fa-circle-play"],
  ["ressource", "موارد", "fa-solid fa-paperclip"],
  ["qcm", "QCM", "fa-regular fa-circle-question"],
];
export function CourseCounts({ counts }) {
  return (
    <Box
      sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 1 }}
    >
      {COUNTS.map(([k, label, icon]) => (
        <Box
          key={k}
          sx={{
            textAlign: "center",
            py: 1,
            borderRadius: "12px",
            bgcolor: "primary.light",
            color: "primary.dark",
          }}
        >
          <i className={icon} aria-hidden="true" style={{ fontSize: 14 }} />
          <Typography fontWeight={800} lineHeight={1.3}>
            {counts?.[k] ?? 0}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            {label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
export function MiniStat({ label, value }) {
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        p: 1.25,
        borderRadius: "12px",
        border: 1,
        borderColor: "divider",
      }}
    >
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography fontWeight={800} noWrap>
        {value}
      </Typography>
    </Box>
  );
}
// `free` vient de GET /courses/me. S'il est absent (GET /courses/:id ne le renvoie pas), on déduit du prix.
export const isFree = (c) => {
  if (!c) return false;
  const v = c.free;
  if (v === true || v === 1 || v === "1" || String(v).toLowerCase() === "true")
    return true;
  if (
    v === false ||
    v === 0 ||
    v === "0" ||
    String(v).toLowerCase() === "false"
  )
    return false;
  return Number(c.price) === 0;
};

// teacher_id est exigé par la validation (entier positif) mais le serveur le remplace par l'id du token.
export const useTeacherId = () => {
  const { profile } = useApp();
  const n = Number(profile?.id ?? profile?.teacher_id);
  return n > 0 ? n : 1;
};
export function CourseFormDialog({ course, matieres, onClose, onSaved }) {
  const { notify } = useApp();
  const teacherId = useTeacherId();
  const edit = !!course;

  const initialFree = course ? isFree(course) : false;
  const [f, setF] = useState({
    title: course?.title ?? "",
    price: course?.price ?? "",
    description: course?.description ?? "",
    matier_id: course?.matier_id ?? course?.matier?.id ?? "",
    free: initialFree,
  });

  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : mediaUrl(course?.image)),
    [file, course],
  );

  useEffect(
    () => () => {
      if (file && preview) URL.revokeObjectURL(preview);
    },
    [file, preview],
  );
  useEffect(() => {
    if (!f.matier_id && matieres[0])
      setF((x) => ({ ...x, matier_id: matieres[0].id }));
  }, [matieres]); // eslint-disable-line

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!f.title.trim() || !f.description.trim() || !f.matier_id) {
      return notify("أكمل جميع الحقول المطلوبة", "error");
    }
    if (f.title.trim().length < 3)
      return notify("عنوان الدورة يجب أن يكون 3 أحرف على الأقل", "error");

    const price = String(f.price).trim();

    if (!f.free && price === "") {
      return notify("يجب إدخال سعر الدورة", "error");
    }

    if (
      price !== "" &&
      (!Number.isFinite(Number(price)) || Number(price) <= 0)
    ) {
      return notify("يجب إدخال سعر صالح أكبر من 0", "error");
    }

    if (price !== "" && Number(price) % 5 !== 0) {
      return notify(
        "يجب أن يكون السعر من مضاعفات 5 (5، 10، 15، ...)",
        "error",
      );
    }

    if (!edit && !file) return notify("اختر صورة للدورة", "error");
    if (file && !/^image\//.test(file.type))
      return notify("الملف المختار ليس صورة", "error");

    const wantFree = !!f.free;
    const fields = {
      title: f.title.trim(),
      ...(price !== "" ? { price: Number(price) } : {}),
      description: f.description.trim(),
      matier_id: Number(f.matier_id),
      teacher_id: teacherId,
      free: wantFree,
    };

    // multipart : TOUT devient une chaîne. Attention : 'false' (et même '0') est « truthy » en JS,
    // donc un backend qui fait `!!body.free` garde le cours gratuit. D'où l'envoi en JSON (vrai booléen)
    // quand il n'y a pas de nouvelle image ; le multipart sert pour la création ou le changement d'image.
    const buildForm = () => {
      const fd = new FormData();
      if (edit) fd.append("id", String(course.id));
      Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v)));
      if (file) fd.append("image", file);
      else if (edit) fd.append("image", course?.image || "");
      return fd;
    };

    try {
      setBusy(true);
      let res;
      if (edit && !file) {
        try {
          res = await api.post("/courses/update", {
            id: course.id,
            ...fields,
            image: course?.image || "",
          });
        } catch (err) {
          // le backend n'accepte peut-être pas le JSON sur cette route → repli sur multipart
          if ([400, 415, 422, 500].includes(err.response?.status))
            res = await api.post("/courses/update", buildForm());
          else throw err;
        }
      } else {
        res = await api.post(
          edit ? "/courses/update" : "/courses",
          buildForm(),
        );
      }
      console.log("✅ Course saved:", res.data);

      // Vérification : si le serveur renvoie `free` et que ça ne correspond pas à ce qu'on a demandé, on prévient.
      const saved = res.data?.data ?? res.data;
      const serverFree = saved?.course?.free ?? saved?.free;
      if (
        serverFree !== undefined &&
        serverFree !== null &&
        isFree({ free: serverFree }) !== wantFree
      ) {
        notify(
          "⚠️ الخادم لم يحدّث حالة الدورة (مجانية/مدفوعة). المشكلة في الـ backend: تحقق من معالجة الحقل free في /courses/update",
          "error",
        );
      } else {
        notify(edit ? "تم تحديث الدورة" : "تم إنشاء الدورة");
      }
      onSaved(Number(f.matier_id));
    } catch (err) {
      console.error(
        "❌ Course save error:",
        JSON.stringify(err.response?.data),
      );
      notify(errMsg(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      fullWidth
      maxWidth="sm"
      PaperProps={{ component: "form", onSubmit: submit }}
    >
      <DialogTitle fontWeight={700}>
        {edit ? "تعديل الدورة" : "إنشاء دورة"}
      </DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
        {!matieres.length && (
          <Alert severity="warning">
            لا توجد مواد مصرّح لك بتدريسها، لا يمكن إنشاء دورة.
          </Alert>
        )}
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Box
            sx={{
              width: 96,
              height: 96,
              flex: "none",
              borderRadius: "16px",
              overflow: "hidden",
              bgcolor: "primary.light",
              display: "grid",
              placeItems: "center",
              color: "primary.main",
            }}
          >
            {preview ? (
              <Box
                component="img"
                src={preview}
                alt=""
                sx={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <PhotoCamera />
            )}
          </Box>
          <Box>
            <Button
              component="label"
              variant="outlined"
              color="inherit"
              startIcon={<PhotoCamera />}
            >
              {file ? file.name : edit ? "تغيير الصورة" : "اختيار صورة *"}
              <input
                hidden
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </Button>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block", mt: 0.5 }}
            >
              {edit
                ? "اتركها فارغة للإبقاء على الصورة الحالية"
                : "الصورة مطلوبة"}
            </Typography>
          </Box>
        </Box>
        <Fld
          label="عنوان الدورة *"
          placeholder="عنوان الدورة"
          value={f.title}
          onChange={set("title")}
        />
        <Fld
          label="المادة *"
          select
          value={f.matier_id}
          onChange={set("matier_id")}
        >
          {matieres.map((m) => (
            <MenuItem key={m.id} value={m.id}>
              {matierLabel(m)}
            </MenuItem>
          ))}
        </Fld>
        <Fld
          label="السعر (دج) *"
          type="number"
          inputProps={{ min: 0 }}
          value={f.price ?? ""}
          onChange={set("price")}
        />
        <Fld
          label="الوصف *"
          multiline
          minRows={3}
          value={f.description}
          onChange={set("description")}
        />

        <FormControlLabel
          control={
            <Switch
              checked={!!f.free}
              onChange={(e) => {
                const checked = e.target.checked;
                setF((prev) => ({ ...prev, free: checked }));
              }}
            />
          }
          label="دورة مجانية"
        />
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, gap: 1 }}>
        <Button
          variant="outlined"
          color="inherit"
          disabled={busy}
          onClick={onClose}
        >
          إلغاء
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={busy || !matieres.length}
        >
          {busy ? "..." : edit ? "حفظ التعديلات" : "إنشاء الدورة"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
