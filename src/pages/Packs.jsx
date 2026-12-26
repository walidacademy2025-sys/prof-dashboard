import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Paper,
  Chip,
  Skeleton,
  Alert,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  MenuItem,
  Checkbox,
  TextField,
  InputAdornment,
} from "@mui/material";

import { api, unwrap, errMsg, mediaUrl } from "../api";
import { useApp } from "../ctx";
import { Confirm, Fld } from "../ui";
import {
  useMatieres,
  fmtMoney,
  useTeacherId,
  isFree,
  CourseCounts,
} from "../Courseform";
import { useMyCourses, flattenCourses } from "../myCourses";
import {
  Add,
  EditOutlined,
  DeleteOutline,
  PhotoCamera,
  Search,
  Clear,
  OpenInNew,
} from "@mui/icons-material";
// ============================================================================
// Packs — nouvelle API (confirmée) :
//   GET  /packs/me  →  [{ filierId, filierName, packs: [{
//          id, title, price, image, description, filer_id, teacher_id,
//          filier: { id, name, niveau: {...} },
//          items: [{ id, pack_id, course_id, reduction, course: { id, title, price, image, description, matier_id, teacher_id, free, content_id } }],
//          totalSales, totalProfit, coursesCount
//        }] }]
//   POST   /packs          form-data : title, price, description, filer_id, teacher_id, items, image (fichier obligatoire)
//   POST   /packs/update   form-data : id + mêmes champs ; image = chaîne obligatoire (+ fichier optionnel pour la remplacer)
//   DELETE /packs/:id      (refusé par le serveur si le pack a des achats)
//   items = JSON [{ "course_id": 101, "reduction": 15 }]  (reduction de 0 à 100, pas de doublon, دورات du prof uniquement)
//   ⚠️ une باقة se rattache à une شعبة via "filer_id" — jamais de "matier_id" sur un pack (ça, c'est pour les دورات).
//
// Le pack.items.course ne contient que les champs de base de la دورة (pas d'objet "matier" ni de "counts") :
// PackItemsDialog complète ces infos en fusionnant avec le cache de /courses/me (useMyCourses).
// ============================================================================

const listOf = (raw) =>
  Array.isArray(raw) ? raw : (raw?.packs ?? raw?.items ?? []);
const flattenPacks = (raw) => {
  const out = [];
  listOf(raw).forEach((x) => {
    if (Array.isArray(x?.packs))
      x.packs.forEach((p) =>
        out.push({
          ...p,
          filer_id: p.filer_id ?? x.filierId ?? x.filer_id,
          filierName: x.filierName,
        }),
      );
    else if (x) out.push(x);
  });
  return out.map((p) => ({ ...p, id: p.id ?? p.pack_id ?? p.packId }));
};
// On GARDE tous les champs du cours (image, prix, matière, compteurs…) pour pouvoir les afficher.
const normItem = (it) => {
  const c = it.course ?? it;
  const id = it.course_id ?? it.courseId ?? c.id ?? it.id;
  return {
    ...c,
    id,
    title: c.title ?? it.title ?? c.name ?? `#${id}`,
    reduction:
      Number(it.reduction ?? it.pivot?.reduction ?? c.reduction ?? 0) || 0,
  };
};
// Cherche récursivement la liste de cours dans n'importe quelle forme de réponse
// (liste directe, { courses }, [{ ..., courses }], { pack: { courses } }, éléments { course: {...} }, etc.)
const findCourseList = (o, d = 0) => {
  if (!o || typeof o !== "object" || d > 4) return null;
  if (!Array.isArray(o)) {
    for (const k of [
      "courses",
      "items",
      "packCourses",
      "pack_courses",
      "pack_items",
    ])
      if (Array.isArray(o[k])) return o[k];
  }
  for (const v of Array.isArray(o) ? o : Object.values(o)) {
    const r = findCourseList(v, d + 1);
    if (r) return r;
  }
  const looksLikeCourses =
    Array.isArray(o) &&
    o.length &&
    o.every(
      (x) =>
        x &&
        typeof x === "object" &&
        (x.course_id ?? x.courseId ?? x.course ?? x.title) !== undefined,
    );
  return looksLikeCourses ? o : null;
};
const itemsFrom = (raw) => {
  // Format réel de GET /packs/:id/items : groupé comme /courses/me → [{ filierId, modules: [{ courses }] }]
  const grouped =
    Array.isArray(raw) && raw.some((x) => Array.isArray(x?.modules));
  const l = grouped ? flattenCourses(raw) : findCourseList(raw);
  return Array.isArray(l) ? l.map(normItem).filter((i) => i.id != null) : null;
};
// Liste vide alors que coursesCount > 0 = le backend ne renvoie pas vraiment les cours → on la considère « inconnue »
const refsOf = (p) => {
  const l = itemsFrom(p);
  return l && (l.length || !Number(p?.coursesCount ?? p?.courses_count))
    ? l
    : null;
};
const filierIdOf = (p) => p?.filer_id ?? p?.filier_id ?? p?.filierId ?? "";

// Va chercher les cours d'un pack quand /packs/me ne les contient pas.
// Seule route existante : GET /packs/:id/items (format groupé filière → modules → cours).
async function fetchPackCourses(pack) {
  try {
    const items = itemsFrom(unwrap(await api.get(`/packs/${pack.id}`)));
    return items && items.length ? items : null;
  } catch {
    return null;
  }
}

// ---- contenu d'un pack : liste des cours avec leurs détails ----
function PackItemsDialog({ pack, onClose }) {
  const { courses } = useMyCourses(); // cache partagé : pas de requête en plus
  const [items, setItems] = useState(refsOf(pack));
  const [err, setErr] = useState(null);
  const byId = useMemo(
    () => new Map(courses.map((c) => [String(c.id), c])),
    [courses],
  );

  useEffect(() => {
    if (items) return;
    let alive = true;
    fetchPackCourses(pack).then((l) => {
      if (!alive) return;
      if (l) setItems(l);
      else
        setErr(
          `الـ API لا يُرجع قائمة دورات الباقة (العدد المسجّل: ${pack.coursesCount ?? "؟"}). يجب أن يُرجع الـ backend الحقل courses داخل /packs/me أو GET /packs/:id.`,
        );
    });
    return () => {
      alive = false;
    };
  }, []); // eslint-disable-line

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle fontWeight={700}>محتوى الباقة: {pack.title}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 1.5, pt: "8px !important" }}>
        {err && <Alert severity="info">{err}</Alert>}
        {!items && !err && (
          <Skeleton
            variant="rounded"
            height={120}
            sx={{ borderRadius: "18px" }}
          />
        )}
        {items && !items.length && (
          <Typography color="text.secondary">
            لا توجد دورات في هذه الباقة.
          </Typography>
        )}
        {items?.map((i) => {
          const c = { ...(byId.get(String(i.id)) ?? {}), ...i }; // détails complets (image, prix, compteurs…)
          const img = mediaUrl(c.image);
          const free = isFree(c);
          const price = Number(c.price) || 0;
          const after = price * (1 - i.reduction / 100);
          return (
            <Box
              key={i.id}
              sx={{
                display: "flex",
                gap: 2,
                p: 1.5,
                border: 1,
                borderColor: "divider",
                borderRadius: "18px",
                flexWrap: { xs: "wrap", sm: "nowrap" },
              }}
            >
              <Box
                sx={{
                  width: 110,
                  height: 110,
                  flex: "none",
                  borderRadius: "14px",
                  overflow: "hidden",
                  bgcolor: "primary.light",
                  display: "grid",
                  placeItems: "center",
                  color: "primary.main",
                }}
              >
                {img ? (
                  <Box
                    component="img"
                    src={img}
                    alt={c.title}
                    loading="lazy"
                    decoding="async"
                    sx={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <i
                    className="fa-regular fa-image"
                    aria-hidden="true"
                    style={{ fontSize: 28 }}
                  />
                )}
              </Box>
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  display: "grid",
                  gap: 0.75,
                  alignContent: "start",
                }}
              >
                <Typography fontWeight={800} lineHeight={1.5}>
                  {c.title}
                </Typography>
                <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                  {c.matier?.matier && (
                    <Chip
                      size="small"
                      label={
                        c.matier.niveau
                          ? `${c.matier.matier} • ${c.matier.niveau}`
                          : c.matier.matier
                      }
                      sx={{
                        bgcolor: "primary.light",
                        color: "primary.dark",
                        fontWeight: 700,
                      }}
                    />
                  )}
                  {free && <Chip size="small" color="success" label="مجانية" />}
                  {i.reduction > 0 && (
                    <Chip
                      size="small"
                      color="success"
                      variant="outlined"
                      label={`خصم ${i.reduction}%`}
                    />
                  )}
                </Box>
                {c.description && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {c.description}
                  </Typography>
                )}
                {c.price !== undefined && (
                  <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                    <Typography fontWeight={800}>{fmtMoney(after)}</Typography>
                    {i.reduction > 0 && (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ textDecoration: "line-through" }}
                      >
                        {fmtMoney(price)}
                      </Typography>
                    )}
                  </Box>
                )}
                {c.counts && <CourseCounts counts={c.counts} />}
                <Button
                  component="a"
                  href={`/courses/${i.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="outlined"
                  size="small"
                  startIcon={<OpenInNew />}
                  sx={{ mt: 1, width: "fit-content" }}
                >
                  فتح الدورة
                </Button>
              </Box>
            </Box>
          );
        })}
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1 }}>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          إغلاق
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ---- création / modification ----
function PackFormDialog({ pack, matieres, onClose, onSaved }) {
  const { notify } = useApp();
  const teacherId = useTeacherId();
  const edit = !!pack;
  const { courses, loading: coursesLoading } = useMyCourses();
  // Un pack se rattache à une FILIÈRE (filer_id), pas à une matière : on liste les filières de tes matières.
  const filieres = useMemo(() => {
    const m = new Map();
    matieres.forEach((x) => {
      if (x.filier_id != null && !m.has(x.filier_id))
        m.set(x.filier_id, x.filier || `#${x.filier_id}`);
    });
    return [...m.entries()].map(([id, name]) => ({ id, name }));
  }, [matieres]);

  const [f, setF] = useState({
    title: pack?.title ?? "",
    price: pack?.price ?? "",
    description: pack?.description ?? "",
    filer_id: filierIdOf(pack),
  });
  const [sel, setSel] = useState({}); // { [idCours]: réduction (texte) }
  const [loadingItems, setLoadingItems] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : mediaUrl(pack?.image)),
    [file, pack],
  );
  useEffect(
    () => () => {
      if (file && preview) URL.revokeObjectURL(preview);
    },
    [file, preview],
  );
  useEffect(() => {
    if (f.filer_id === "" && filieres[0])
      setF((x) => ({ ...x, filer_id: filieres[0].id }));
  }, [filieres]); // eslint-disable-line

  // en modification : on précharge les cours déjà dans le pack (le serveur remplace toute la liste à l'enregistrement)
  useEffect(() => {
    if (!edit) return;
    const apply = (list) => {
      const o = {};
      list.forEach((i) => {
        o[i.id] = String(i.reduction);
      });
      setSel(o);
    };
    const refs = refsOf(pack);
    if (refs) {
      apply(refs);
      return;
    }
    setLoadingItems(true);
    fetchPackCourses(pack)
      .then((l) => {
        if (l) apply(l);
      })
      .finally(() => setLoadingItems(false));
  }, []); // eslint-disable-line

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pickable = courses.filter(
    (c) => String(c.filierId ?? c.matier?.filier_id) === String(f.filer_id),
  );
  const toggle = (id) =>
    setSel((s) => {
      const n = { ...s };
      if (id in n) delete n[id];
      else n[id] = "0";
      return n;
    });

  const submit = async (e) => {
    e.preventDefault();
    if (
      !f.title.trim() ||
      String(f.price).trim() === "" ||
      !f.description.trim() ||
      f.filer_id === ""
    )
      return notify("أكمل جميع الحقول المطلوبة", "error");
    if (f.title.trim().length < 3)
      return notify("عنوان الباقة يجب أن يكون 3 أحرف على الأقل", "error");
    if (Number.isNaN(Number(f.price)) || Number(f.price) < 0)
      return notify("السعر غير صالح", "error");
    if (!edit && !file) return notify("اختر صورة للباقة", "error");
    if (file && !/^image\//.test(file.type))
      return notify("الملف المختار ليس صورة", "error");
    const ids = Object.keys(sel);
    if (!ids.length) return notify("اختر دورة واحدة على الأقل", "error");
    const payload = ids.map((id) => ({
      id: Number(id),
      reduction: sel[id] === "" ? 0 : Number(sel[id]),
    }));
    if (
      payload.some(
        (c) =>
          Number.isNaN(c.reduction) || c.reduction < 0 || c.reduction > 100,
      )
    )
      return notify("نسبة التخفيض يجب أن تكون بين 0 و 100", "error");

    const invalidCourses = ids.filter((id) => {
      const course = courses.find((c) => String(c.id) === String(id));

      return (
        !course ||
        String(course.filierId ?? course.matier?.filier_id) !==
          String(f.filer_id)
      );
    });

    if (invalidCourses.length > 0) {
      return notify(
        "لا يمكن إضافة دورات من شعب مختلفة إلى نفس الباقة",
        "error",
      );
    }

    const fd = new FormData();
    if (edit) fd.append("id", String(pack.id));
    fd.append("title", f.title.trim());
    fd.append("price", String(f.price));
    fd.append("description", f.description.trim());
    fd.append("filer_id", String(f.filer_id)); // (sic) clé du backend : « filer_id » — PAS matier_id (une باقة se rattache à une شعبة, pas à une مادة)
    fd.append("teacher_id", String(teacherId)); // exigé, puis remplacé par l'id du token côté serveur
    fd.append("courses", JSON.stringify(payload)); // ex. [{ "id": 2, "reduction": 25 }]
    if (file)
      fd.append("image", file); // fichier = nouvelle image (obligatoire à la création)
    else if (edit) fd.append("image", pack.image || ""); // chaîne exigée par la validation ; l'image actuelle est conservée
    try {
      setBusy(true);
      await api.post(edit ? "/packs/update" : "/packs", fd);
      notify(edit ? "تم تحديث الباقة" : "تم إنشاء الباقة");
      onSaved();
    } catch (err) {
      console.error(
        `Packs ${edit ? "update" : "create"} error:`,
        err.response?.status,
        err.response?.data,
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
        {edit ? "تعديل الباقة" : "إنشاء باقة"}
      </DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
        {!filieres.length && (
          <Alert severity="warning">
            لا توجد مواد مصرّح لك بتدريسها، لا يمكن إنشاء باقة.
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
          label="عنوان الباقة * (3 أحرف على الأقل)"
          value={f.title}
          onChange={set("title")}
        />
        <Fld
          label="الشعبة *"
          select
          value={f.filer_id}
          onChange={(e) => {
            set("filer_id")(e);
            setSel({});
          }}
        >
          {filieres.map((x) => (
            <MenuItem key={x.id} value={x.id}>
              {x.name}
            </MenuItem>
          ))}
        </Fld>
        <Fld
          label="السعر (دج) *"
          type="number"
          inputProps={{ min: 0 }}
          value={f.price}
          onChange={set("price")}
        />
        <Fld
          label="الوصف *"
          multiline
          minRows={3}
          value={f.description}
          onChange={set("description")}
        />

        <Box>
          <Typography
            variant="body2"
            fontWeight={600}
            color="text.secondary"
            mb={1}
          >
            دورات الباقة * (مع نسبة التخفيض لكل دورة، من 0 إلى 100)
          </Typography>
          <Box
            sx={{
              border: 1,
              borderColor: "divider",
              borderRadius: "16px",
              p: 1,
              display: "grid",
              gap: 0.5,
              maxHeight: 280,
              overflow: "auto",
            }}
          >
            {(coursesLoading || loadingItems) && (
              <Skeleton variant="rounded" height={48} />
            )}
            {!coursesLoading && !pickable.length && (
              <Typography color="text.secondary" sx={{ p: 1.5 }}>
                لا توجد دورات لك في هذه الشعبة. أنشئ دورة أولًا.
              </Typography>
            )}
            {pickable.map((c) => {
              const on = c.id in sel;
              return (
                <Box
                  key={c.id}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    px: 0.5,
                    borderRadius: "12px",
                    bgcolor: on ? "primary.light" : "transparent",
                  }}
                >
                  <Checkbox checked={on} onChange={() => toggle(c.id)} />
                  <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>
                    {c.title}
                  </Typography>
                  {on && (
                    <TextField
                      size="small"
                      type="number"
                      label="خصم %"
                      value={sel[c.id]}
                      onChange={(e) =>
                        setSel((s) => ({ ...s, [c.id]: e.target.value }))
                      }
                      inputProps={{ min: 0, max: 100 }}
                      sx={{ width: 110 }}
                    />
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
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
          disabled={busy || !filieres.length}
        >
          {busy ? "..." : edit ? "حفظ التعديلات" : "إنشاء الباقة"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function PackCard({ p, filierName, onItems, onEdit, onDelete }) {
  const img = mediaUrl(p.image);
  const n =
    refsOf(p)?.length ?? p.coursesCount ?? p.courses_count ?? p.items_count;
  return (
    <Paper
      sx={{
        borderRadius: "28px",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        boxShadow: "none",
      }}
    >
      <Box
        onClick={onItems}
        sx={{
          cursor: "pointer",
          aspectRatio: "1 / 1",
          bgcolor: "primary.light",
          display: "grid",
          placeItems: "center",
          color: "primary.main",
        }}
      >
        {img ? (
          <Box
            component="img"
            src={img}
            alt={p.title}
            loading="lazy"
            decoding="async"
            sx={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        ) : (
          <i
            className="fa-solid fa-box-open"
            aria-hidden="true"
            style={{ fontSize: 40 }}
          />
        )}
      </Box>
      <Box sx={{ p: 2, display: "grid", gap: 1.5 }}>
        <Typography
          onClick={onItems}
          sx={{
            cursor: "pointer",
            fontWeight: 800,
            fontSize: 18,
            lineHeight: 1.5,
          }}
        >
          {p.title}
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {filierName && (
            <Chip
              size="small"
              label={filierName}
              sx={{
                bgcolor: "primary.light",
                color: "primary.dark",
                fontWeight: 700,
              }}
            />
          )}
          {n !== undefined && <Chip size="small" label={`${n} دورات`} />}
        </Box>
        {p.description && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {p.description}
          </Typography>
        )}
        <Typography sx={{ fontWeight: 800, fontSize: 20 }}>
          {fmtMoney(p.price)}
        </Typography>
        <Box sx={{ display: "flex", gap: 1 }}>
          <MiniLine label="إجمالي المبيعات" value={p.totalSales ?? 0} />
          <MiniLine
            label="إجمالي الأرباح"
            value={fmtMoney(p.totalProfit ?? 0)}
          />
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Button variant="contained" fullWidth onClick={onItems}>
            عرض المحتوى
          </Button>
          <IconButton onClick={onEdit} aria-label="تعديل">
            <EditOutlined />
          </IconButton>
          <IconButton onClick={onDelete} color="error" aria-label="حذف">
            <DeleteOutline />
          </IconButton>
        </Box>
      </Box>
    </Paper>
  );
}
const MiniLine = ({ label, value }) => (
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

export default function Packs() {
  const { notify } = useApp();
  const { matieres } = useMatieres();
  const [packs, setPacks] = useState(null);
  const [err, setErr] = useState(null);
  const [form, setForm] = useState(null); // null | { pack }
  const [view, setView] = useState(null);
  const [del, setDel] = useState(null);
  const [selF, setSelF] = useState(null);
  const [q, setQ] = useState("");
  const [showAll, setShowAll] = useState(false);
  const filierNames = useMemo(() => {
    const m = {};
    matieres.forEach((x) => {
      if (x.filier_id != null) m[x.filier_id] = x.filier;
    });
    return m;
  }, [matieres]);
  const filieres = useMemo(() => {
    const groups = new Map();
    (packs || []).forEach((p) => {
      const id = filierIdOf(p);
      const name =
        p.filier?.name ?? p.filierName ?? filierNames[id] ?? `#${id}`;
      if (!groups.has(String(id))) groups.set(String(id), { id, name });
    });
    return [...groups.values()];
  }, [packs, filierNames]);
  const query = q.trim().toLowerCase();
  const searching = query !== "";
  const selectedFilier =
    filieres.find((x) => String(x.id) === String(selF)) ?? filieres[0];
  const visiblePacks = useMemo(
    () =>
      (packs || []).filter((p) => {
        if (searching) {
          const filierName =
            p.filier?.name ?? p.filierName ?? filierNames[filierIdOf(p)];
          return [p.title, p.description, filierName]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(query);
        }
        return showAll || String(filierIdOf(p)) === String(selectedFilier?.id);
      }),
    [packs, filierNames, query, searching, showAll, selectedFilier],
  );

  const load = useCallback(
    () =>
      api
        .get("/packs/me")
        .then((r) => {
          setPacks(flattenPacks(unwrap(r)));
          setErr(null);
        })
        .catch((e) => setErr(errMsg(e))),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const doDelete = async () => {
    const p = del;
    setDel(null);
    try {
      await api.delete(`/packs/${p.id}`);
      notify("تم حذف الباقة");
      load();
    } catch (e) {
      notify(errMsg(e), "error");
    } // ex. : le pack a déjà des achats
  };

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography variant="h5" fontWeight={800}>
            باقاتي
          </Typography>
          <Typography color="text.secondary">
            اجمع عدة دورات في باقة واحدة مع تخفيض لكل دورة.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setForm({ pack: null })}
          sx={{ height: 48 }}
        >
          إنشاء باقة
        </Button>
      </Box>
      {err && <Alert severity="error">{err}</Alert>}
      {packs === null && !err && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 2.5,
          }}
        >
          {[0, 1, 2].map((i) => (
            <Skeleton
              key={i}
              variant="rounded"
              height={380}
              sx={{ borderRadius: "28px" }}
            />
          ))}
        </Box>
      )}
      {packs && !packs.length && (
        <Paper
          sx={{
            p: 4,
            textAlign: "center",
            borderRadius: "28px",
            boxShadow: "none",
          }}
        >
          <Typography color="text.secondary" mb={2}>
            لا توجد حزم بعد. ابدأ بإنشاء حزمتك الأولى.
          </Typography>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setForm({ pack: null })}
          >
            إنشاء باقة
          </Button>
        </Paper>
      )}
      {!!packs?.length && (
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
          <TextField
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث باسم الباقة أو الشعبة..."
            sx={{ flex: 1, minWidth: 240 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: q ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => setQ("")}
                    aria-label="مسح البحث"
                  >
                    <Clear fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
          />
          <Button
            variant={showAll ? "contained" : "outlined"}
            sx={{
              borderRadius: "12px",
              fontWeight: 700,
              ...(showAll
                ? {}
                : { color: "text.primary", borderColor: "divider" }),
              flex: "none",
            }}
            disabled={searching}
            onClick={() => setShowAll((s) => !s)}
          >
            {showAll ? "عرض حسب الشعبة" : "عرض كل الباقات"}
          </Button>
        </Box>
      )}
      {!!packs?.length && !searching && !showAll && (
        <Box>
          <Typography
            variant="body2"
            color="text.secondary"
            fontWeight={600}
            mb={1}
          >
            الشعبة
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {filieres.map((x) => (
              <Button
                key={String(x.id)}
                variant={
                  String(x.id) === String(selectedFilier?.id)
                    ? "contained"
                    : "outlined"
                }
                sx={{
                  borderRadius: "12px",
                  fontWeight: 700,
                  ...(String(x.id) === String(selectedFilier?.id)
                    ? {}
                    : { color: "text.primary", borderColor: "divider" }),
                }}
                onClick={() => setSelF(x.id)}
              >
                {x.name}
              </Button>
            ))}
          </Box>
        </Box>
      )}
      {!!packs?.length && !visiblePacks.length && (
        <Paper
          sx={{
            p: 3,
            textAlign: "center",
            borderRadius: "28px",
            boxShadow: "none",
          }}
        >
          <Typography color="text.secondary">
            {searching
              ? "لا توجد نتائج مطابقة لبحثك."
              : "لا توجد باقات في هذه الشعبة."}
          </Typography>
        </Paper>
      )}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
          gap: 2.5,
        }}
      >
        {visiblePacks.map((p, i) => (
          <PackCard
            key={p.id ?? i}
            p={p}
            filierName={
              p.filier?.name ?? p.filierName ?? filierNames[filierIdOf(p)]
            }
            onItems={() => setView(p)}
            onEdit={() => setForm({ pack: p })}
            onDelete={() => setDel(p)}
          />
        ))}
      </Box>
      {form && (
        <PackFormDialog
          pack={form.pack}
          matieres={matieres}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            load();
          }}
        />
      )}
      {view && <PackItemsDialog pack={view} onClose={() => setView(null)} />}
      {del && (
        <Confirm
          text={`حذف الباقة «${del.title}» ؟`}
          onYes={doDelete}
          onClose={() => setDel(null)}
        />
      )}
    </Box>
  );
}
