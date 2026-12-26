import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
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
  TextField,
  MenuItem,
  Tabs,
  Tab,
  ToggleButtonGroup,
  ToggleButton,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import {
  ArrowForward,
  EditOutlined,
  DeleteOutline,
  Add,
  CloudUpload,
  OpenInNew,
  PhotoCamera,
  WarningAmber,
  InsertLink,
  AttachFile,
  ExpandMore,
  ContentCopy,
} from "@mui/icons-material";
import { api, unwrap, errMsg, mediaUrl } from "../api";
import { useApp } from "../ctx";
import { Confirm, Fld } from "../ui";
import {
  CourseFormDialog,
  CourseCounts,
  MiniStat,
  fmtMoney,
  useMatieres,
  isFree,
} from "../Courseform";
import { flattenCourses, loadMyCourses } from "../myCourses";

// ============================================================================
// SOURCES
// ============================================================================
const SOURCE_TYPES = [
  { value: "pdf", label: "PDF", icon: "fa-regular fa-file-pdf" },
  { value: "video", label: "فيديو", icon: "fa-regular fa-circle-play" },
  { value: "ressource", label: "موارد", icon: "fa-solid fa-paperclip" },
];

const sourceUrl = (url) => {
  const value = String(url ?? "").trim();

  if (/^https?:\/\//i.test(value)) return value;

  return `https://walid-academy.com${value.startsWith("/") ? "" : "/"}${value}`;
};

const sourceIcon = (t) =>
  SOURCE_TYPES.find((x) => x.value === t)?.icon || "fa-regular fa-file";

function SourceFormDialog({ courseId, source, onClose, onSaved, lockType }) {
  const { notify } = useApp();
  const edit = !!source;
  // lockType : quand on ajoute depuis l'onglet PDF / فيديو / موارد, le type est déjà déterminé par l'onglet
  const [f, setF] = useState({
    type: source?.type ?? lockType ?? "pdf",
    name: source?.name ?? "",
    url: source?.url ?? "",
  });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  // لنوع "موارد" فقط : هل نضع رابطًا أو نرفع ملفًا ؟ (نخمّن القيمة الابتدائية من المصدر الحالي عند التعديل)
  const [resMode, setResMode] = useState(() =>
    source?.type === "ressource" && !source?.url ? "file" : "url",
  );

  const set = (k) => (e) => {
    const val = e.target.value;
    if (k === "type") {
      setFile(null);
      setF((prev) => ({ ...prev, type: val, url: "" }));
      if (val === "ressource") setResMode("url");
    } else {
      setF((prev) => ({ ...prev, [k]: val }));
    }
  };

  const isVideo = f.type === "video";
  const isPdf = f.type === "pdf";
  const isRessource = f.type === "ressource";
  // video -> رابط فقط | pdf -> ملف فقط | ressource -> رابط أو ملف (حسب resMode)
  const showUrl = isVideo || (isRessource && resMode === "url");
  const showFile = isPdf || (isRessource && resMode === "file");

  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return notify("أدخل اسم المصدر", "error");
    if (showUrl && !f.url.trim()) return notify("أدخل الرابط", "error");
    if (showFile && !file && !edit) return notify("اختر ملفًا", "error");

    const hasOldFile = source?.url && source.url.trim() !== "";
    const isBuggyUpdate = edit && showFile && !hasOldFile && file;

    try {
      setBusy(true);

      if (isBuggyUpdate) {
        await api.delete(`/courses/sources/${source.id}`);
        const fdCreate = new FormData();
        fdCreate.append("course_id", String(courseId));
        fdCreate.append("type", f.type);
        fdCreate.append("name", f.name.trim());
        fdCreate.append("file", file);
        await api.post("/courses/sources", fdCreate);
      } else {
        const fd = new FormData();
        fd.append("course_id", String(courseId));
        fd.append("type", f.type);
        fd.append("name", f.name.trim());
        if (edit) fd.append("source_id", String(source.id));

        if (showUrl) {
          fd.append("url", f.url.trim());
        } else if (showFile && file) {
          fd.append("file", file);
        }

        await api.post(
          edit ? "/courses/sources/update" : "/courses/sources",
          fd,
        );
      }

      notify(edit ? "تم تحديث المصدر" : "تم إنشاء المصدر");
      onSaved();
    } catch (err) {
      console.error("❌ Erreur complète :", err.response?.data);
      notify(errMsg(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      fullWidth
      maxWidth="sm"
      PaperProps={{ component: "form", onSubmit: submit }}
    >
      <DialogTitle fontWeight={700}>
        {edit ? "تعديل المصدر" : "إضافة مصدر"}
      </DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
        {!lockType && (
          <Fld
            label="النوع *"
            select
            value={f.type}
            onChange={set("type")}
            disabled={edit}
          >
            {SOURCE_TYPES.map((t) => (
              <MenuItem key={t.value} value={t.value}>
                {t.label}
              </MenuItem>
            ))}
          </Fld>
        )}

        <Fld label="الاسم *" value={f.name} onChange={set("name")} />

        {isRessource && (
          <ToggleButtonGroup
            exclusive
            fullWidth
            color="primary"
            size="small"
            value={resMode}
            onChange={(e, val) => {
              if (!val) return;
              setResMode(val);
              setFile(null);
              setF((prev) => ({ ...prev, url: "" }));
            }}
          >
            <ToggleButton value="url">
              <InsertLink fontSize="small" sx={{ ml: 1 }} /> رابط
            </ToggleButton>
            <ToggleButton value="file">
              <AttachFile fontSize="small" sx={{ ml: 1 }} /> ملف
            </ToggleButton>
          </ToggleButtonGroup>
        )}

        {showUrl && (
          <Fld
            label="الرابط *"
            value={f.url}
            onChange={set("url")}
            placeholder="https://..."
          />
        )}

        {showFile && (
          <Button
            component="label"
            variant="outlined"
            color="inherit"
            startIcon={<CloudUpload />}
          >
            {file ? file.name : edit ? "اختيار ملف بديل" : "اختيار ملف *"}
            <input
              hidden
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </Button>
        )}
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
        <Button type="submit" variant="contained" disabled={busy}>
          {busy ? "..." : edit ? "حفظ" : "إنشاء"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// libellés spécifiques quand la section est filtrée par type (onglets PDF / فيديو / موارد)
const TYPE_TITLE = { pdf: "PDF", video: "فيديو", ressource: "موارد" };
const TYPE_ADD_LABEL = {
  pdf: "إضافة PDF",
  video: "إضافة فيديو",
  ressource: "إضافة مورد",
};
const TYPE_EMPTY_LABEL = {
  pdf: "لا توجد ملفات PDF بعد.",
  video: "لا توجد فيديوهات بعد.",
  ressource: "لا توجد موارد بعد.",
};

function SourcesSection({ courseId, sources, onChange, embedded, type }) {
  const { notify } = useApp();
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);

  // si `type` est fourni (onglet PDF / فيديو / موارد), on n'affiche/ajoute que ce type
  const list = type ? (sources || []).filter((s) => s.type === type) : sources;

  const doDelete = async () => {
    const s = del;
    setDel(null);
    try {
      await api.delete(`/courses/sources/${s.id}`);
      notify("تم حذف المصدر");
      onChange();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };

  // dans la page (hors onglet) la section est une carte Paper ; dans l'onglet elle n'est qu'un Box (le Paper de l'onglet suffit)
  const Wrapper = embedded ? Box : Paper;
  const wrapperSx = embedded
    ? { display: "grid", gap: 2 }
    : {
        p: { xs: 2.5, sm: 3 },
        borderRadius: "28px",
        boxShadow: "none",
        display: "grid",
        gap: 2,
      };

  return (
    <Wrapper sx={wrapperSx}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        {!embedded && (
          <Typography variant="h6" fontWeight={800}>
            {type ? TYPE_TITLE[type] : "المصادر"}
          </Typography>
        )}
        <Button
          startIcon={<Add />}
          variant="contained"
          onClick={() => setForm({ source: null })}
          sx={{ ml: embedded ? "auto" : 0 }}
        >
          {type ? TYPE_ADD_LABEL[type] : "إضافة مصدر"}
        </Button>
      </Box>
      {!list?.length && (
        <Typography color="text.secondary">
          {type ? TYPE_EMPTY_LABEL[type] : "لا توجد مصادر بعد."}
        </Typography>
      )}
      {list?.map((s) => (
        <Box
          key={s.id}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            p: 1.5,
            border: 1,
            borderColor: "divider",
            borderRadius: "16px",
          }}
        >
          <i
            className={sourceIcon(s.type)}
            aria-hidden="true"
            style={{ fontSize: 18 }}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography fontWeight={700} noWrap>
              {s.name}
            </Typography>
            <Chip
              size="small"
              label={
                SOURCE_TYPES.find((t) => t.value === s.type)?.label || s.type
              }
              sx={{ mt: 0.5 }}
            />
          </Box>
          {s.url && (
            <IconButton
              size="small"
              href={s.type === "ressource" ? sourceUrl(s.url) : s.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <OpenInNew fontSize="small" />
            </IconButton>
          )}
          <IconButton
            size="small"
            onClick={() => setForm({ source: s })}
            aria-label="تعديل"
          >
            <EditOutlined fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            color="error"
            onClick={() => setDel(s)}
            aria-label="حذف"
          >
            <DeleteOutline fontSize="small" />
          </IconButton>
        </Box>
      ))}
      {form && (
        <SourceFormDialog
          courseId={courseId}
          source={form.source}
          lockType={form.source ? undefined : type}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            onChange();
          }}
        />
      )}
      {del && (
        <Confirm
          text={`حذف المصدر «${del.name}» ؟`}
          onYes={doDelete}
          onClose={() => setDel(null)}
        />
      )}
    </Wrapper>
  );
}

// ============================================================================
// QCM : règles, exemples, prompt, validation
// ============================================================================
const MAX_QUESTIONS_PER_BATCH = 20; // الحد الأقصى للأسئلة الجديدة/المعدّلة في كل عملية (مجموع كل الـ QCM)
const MIN_QUESTIONS_PER_QCM = 5; // الحد الأدنى للأسئلة في كل QCM
const RESPONSES_PER_QUESTION = 4; // عدد الإجابات بالضبط في كل سؤال
const NO_QCMS = [];

const isTrue = (v) =>
  v === true || v === 1 || v === "1" || String(v).toLowerCase() === "true";
const norm = (s) => String(s ?? "").trim();
const respsOf = (qu) => qu?.reponses || qu?.responses || [];

// ---- أمثلة (كل سؤال = 4 إجابات + تبرير، وكل QCM = 5 أسئلة على الأقل) ----
const SAMPLE_QS = [
  [
    "ما ناتج 9 × 6 ؟",
    [
      ["54", "لأن 9 × 6 = 54"],
      ["45", "هذا ناتج 9 × 5 وليس 9 × 6"],
      ["63", "هذا ناتج 9 × 7 وليس 9 × 6"],
      ["48", "هذا ناتج 8 × 6 وليس 9 × 6"],
    ],
    0,
  ],
  [
    "أي الأعداد التالية عدد أولي؟",
    [
      ["9", "العدد 9 يقبل القسمة على 3"],
      ["11", "العدد 11 لا يقبل القسمة إلا على 1 وعلى نفسه"],
      ["15", "العدد 15 يقبل القسمة على 3 و 5"],
      ["21", "العدد 21 يقبل القسمة على 3 و 7"],
    ],
    1,
  ],
  [
    "ما قيمة 2 أس 3 ؟",
    [
      ["6", "هذا ناتج 2 × 3 وليس 2 أس 3"],
      ["8", "لأن 2 × 2 × 2 = 8"],
      ["9", "هذا ناتج 3 أس 2 وليس 2 أس 3"],
      ["5", "هذا ناتج 2 + 3 وليس 2 أس 3"],
    ],
    1,
  ],
  [
    "ما مشتقة الدالة f(x) = x² ؟",
    [
      ["2x", "لأن مشتقة x أس n هي n × x أس (n-1)"],
      ["x", "هذه ليست المشتقة، إذ يجب ضرب x في الأس 2"],
      ["x²", "هذه الدالة نفسها وليست مشتقتها"],
      ["2", "هذه مشتقة الدالة 2x وليست x²"],
    ],
    0,
  ],
  [
    "ما قيمة العدد e أس 0 ؟",
    [
      ["0", "أي عدد غير معدوم مرفوع للأس 0 يساوي 1 وليس 0"],
      ["1", "لأن أي عدد غير معدوم مرفوع للأس 0 يساوي 1"],
      ["e", "هذه قيمة e أس 1 وليس e أس 0"],
      ["∞", "القيمة منتهية وتساوي 1"],
    ],
    1,
  ],
];

const sampleCreateQuestion = ([title, answers, correctIdx]) => ({
  action: "create",
  title,
  mutilple: false,
  require_image: false,
  image: "",
  responses: answers.map(([t, j], i) => ({
    action: "create",
    title: t,
    correct: i === correctIdx,
    justification: j,
  })),
});

const exampleCreate = (courseId) => ({
  course_id: Number(courseId),
  qcms: [
    {
      action: "create",
      title: "أسئلة متنوعة",
      questions: SAMPLE_QS.map(sampleCreateQuestion),
    },
  ],
});

// مثال التعديل : يظهر فقط ما تم تعديله أو إنشاؤه أو حذفه (لا يوجد skip)
const exampleUpdate = (courseId) => ({
  course_id: Number(courseId),
  qcms: [
    {
      action: "update",
      id: 1,
      title: "أسئلة متنوعة (عنوان معدّل)",
      questions: [
        {
          // سؤال موجود وتم تعديله : نكتب إجاباته الأربع مع id
          action: "update",
          id: 1,
          title: "ما ناتج 9 × 6 ؟",
          mutilple: false,
          require_image: false,
          image: "",
          responses: [
            {
              action: "update",
              id: 1,
              title: "54",
              correct: true,
              justification: "لأن 9 × 6 = 54",
            },
            {
              action: "update",
              id: 2,
              title: "45",
              correct: false,
              justification: "هذا ناتج 9 × 5 وليس 9 × 6",
            },
            {
              action: "update",
              id: 3,
              title: "63",
              correct: false,
              justification: "هذا ناتج 9 × 7 وليس 9 × 6",
            },
            {
              action: "update",
              id: 4,
              title: "48",
              correct: false,
              justification: "هذا ناتج 8 × 6 وليس 9 × 6",
            },
          ],
        },
        // سؤال جديد داخل QCM موجودة (بدون id)
        sampleCreateQuestion(SAMPLE_QS[1]),
        // سؤال موجود تم حذفه
        { action: "delete", id: 5 },
      ],
    },
    // QCM جديدة بالكامل (5 أسئلة على الأقل)
    {
      action: "create",
      title: "QCM جديدة",
      questions: SAMPLE_QS.map(sampleCreateQuestion),
    },
    // QCM موجودة تم حذفها
    { action: "delete", id: 2 },
  ],
});

// ---- البرومبت (بالعربية) ----
function buildPrompt(mode, courseId, currentJson) {
  const isUpdate = mode === "update";
  const example = JSON.stringify(
    isUpdate ? exampleUpdate(courseId) : exampleCreate(courseId),
    null,
    2,
  );

  const lines = [
    "أنت مساعد متخصص في كتابة أسئلة QCM (اختيار من متعدد) لأساتذة المنصة التعليمية.",
    isUpdate
      ? "مهمتك: تعديل QCM موجودة (تعديل أسئلتها أو إضافة أسئلة جديدة أو حذف أسئلة) حسب طلب الأستاذ، ثم إرجاع النتيجة بصيغة JSON صالحة تُلصق مباشرة في لوحة الأستاذ."
      : "مهمتك: إنشاء QCM جديدة حسب طلب الأستاذ، ثم إرجاع النتيجة بصيغة JSON صالحة تُلصق مباشرة في لوحة الأستاذ.",
    "",
    "══════ القواعد الإلزامية ══════",
    "1) اللغة: أجب دائمًا باللغة العربية، واشرح للأستاذ بالعربية وبشكل مختصر ما قمت به قبل كتلة الـ JSON. أما مفاتيح الـ JSON (مثل title و correct و justification) فتبقى بالإنجليزية كما في المثال.",
    "2) عدد الإجابات: كل سؤال يجب أن يحتوي على 4 إجابات بالضبط (responses)، لا أكثر ولا أقل، وغير مسموح بأي عدد آخر. إذا طلب الأستاذ عددًا مختلفًا من الإجابات فاعتذر بلطف، وأخبره أن النظام يعتمد 4 إجابات لكل سؤال، وأنشئ 4 إجابات. ولا تطلب من الأستاذ أبدًا أن يزيد عدد الإجابات أو ينقصه.",
    `3) عدد الأسئلة في كل QCM: كل QCM يجب أن تحتوي على ${MIN_QUESTIONS_PER_QCM} أسئلة على الأقل.`,
    `4) الحد الأقصى: لا تُنشئ ولا تعدّل أكثر من ${MAX_QUESTIONS_PER_BATCH} سؤالًا في المرة الواحدة، ويُحسب هذا العدد على مجموع كل الـ QCM معًا (مثال: 10 أسئلة في QCM الأولى + 10 في الثانية = 20، وهو الحد الأقصى). إذا كان المطلوب أكثر من ${MAX_QUESTIONS_PER_BATCH} سؤالًا فقسّمه إلى أجزاء: أنشئ الجزء الأول فقط (حتى ${MAX_QUESTIONS_PER_BATCH} سؤالًا)، ثم أخبر الأستاذ بالعربية أن يضيفه أولًا في لوحة التحكم، وبعد ذلك يطلب منك توليد الجزء التالي.`,
    "5) التبرير (justification): لكل إجابة، سواء كانت صحيحة أو خاطئة، اكتب تبريرًا قصيرًا وواضحًا بالعربية يشرح سبب كونها صحيحة أو خاطئة.",
    "6) الإجابات الصحيحة: إذا كان mutilple = false فيجب أن تكون إجابة واحدة فقط صحيحة (correct: true)، وإذا كان mutilple = true فتكون إجابتان صحيحتان أو أكثر.",
    '7) الصور: اترك الحقل image فارغًا "" دائمًا ولا تخترع روابط. إذا كان السؤال يحتاج إلى صورة فاجعل require_image = true وسيرفعها الأستاذ لاحقًا.',
    "8) لا تضف أي مفاتيح غير موجودة في المثال، ولا تضع تعليقات داخل الـ JSON، وأرجع JSON واحدًا فقط داخل كتلة كود واحدة.",
    `9) course_id يجب أن يكون ${Number(courseId)}.`,
  ];

  if (isUpdate) {
    lines.push(
      "",
      "══════ قواعد التعديل ══════",
      '- أرجع في الـ JSON فقط العناصر التي تم إنشاؤها أو تعديلها أو حذفها. أي QCM أو سؤال لم يتغير يجب ألا يظهر في الـ JSON إطلاقًا، ولا تستخدم action: "skip" أبدًا.',
      '- استخدم action: "update" مع نفس id الموجود في الـ JSON الحالي للعنصر المعدَّل، و action: "create" (بدون id) للعنصر الجديد، و action: "delete" مع id فقط للعنصر المحذوف.',
      '- السؤال المعدَّل يجب أن يحتوي على مصفوفة responses تضم إجاباته الأربع (action: "update" مع id كل إجابة). ولا يجوز أن ينتهي أي سؤال بعدد إجابات غير 4 (مثلًا: لاستبدال إجابة احذفها بـ action: "delete" وأضف إجابة جديدة بـ action: "create").',
      `- بعد التعديل يجب ألا ينقص عدد أسئلة أي QCM عن ${MIN_QUESTIONS_PER_QCM}.`,
    );
  } else {
    lines.push(
      "",
      "══════ قواعد الإنشاء ══════",
      '- كل العناصر هنا جديدة، لذلك استخدم action: "create" في كل QCM وكل سؤال وكل إجابة، وبدون id.',
    );
  }

  lines.push(
    "",
    "══════ مثال على الصيغة المطلوبة ══════",
    "```json",
    example,
    "```",
  );

  if (isUpdate) {
    lines.push(
      "",
      "══════ الـ JSON الحالي للـ QCM في هذه الدورة (استخدم الـ id الموجودة فيه) ══════",
      "```json",
      currentJson ||
        JSON.stringify({ course_id: Number(courseId), qcms: [] }, null, 2),
      "```",
    );
  }

  lines.push(
    "",
    "══════ طلب الأستاذ ══════",
    "(اكتب هنا ما تريد: الموضوع، المستوى، عدد الأسئلة...)",
  );

  return lines.join("\n");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

// ---- التحقق من الـ JSON ----
// هل تغيّر السؤال فعلًا مقارنة بالموجود؟ (حتى لا نحسب الأسئلة غير المعدّلة ضمن حد الـ 20)
function questionChanged(op, ex) {
  if (op.title !== undefined && norm(op.title) !== norm(ex.title)) return true;
  if (op.mutilple !== undefined && isTrue(op.mutilple) !== isTrue(ex.mutilple))
    return true;
  if (
    op.require_image !== undefined &&
    isTrue(op.require_image) !== isTrue(ex.require_image)
  )
    return true;
  if (op.image !== undefined && norm(op.image) !== norm(ex.image)) return true;
  const exResp = new Map(respsOf(ex).map((r) => [r.id, r]));
  return (op.responses || []).some((r) => {
    if (r.action === "create" || r.action === "delete") return true;
    if (r.action === "update") {
      const old = exResp.get(r.id);
      if (!old) return true;
      return (
        (r.title !== undefined && norm(r.title) !== norm(old.title)) ||
        (r.correct !== undefined &&
          isTrue(r.correct) !== isTrue(old.correct)) ||
        (r.justification !== undefined &&
          norm(r.justification) !== norm(old.justification))
      );
    }
    return false;
  });
}

function validateQcmJson(body, mode, existing) {
  const errors = [];
  let generated = 0;
  const list = body?.qcms;
  if (!Array.isArray(list))
    return { errors: ["يجب أن يحتوي الـ JSON على مصفوفة qcms"], generated: 0 };

  const exQcms = new Map((existing || []).map((q) => [q.id, q]));

  const checkNewResponses = (resps, label) => {
    const count = (resps || []).filter((r) => r?.action !== "delete").length;
    if (count !== RESPONSES_PER_QUESTION) {
      errors.push(
        `${label}: عدد الإجابات ${count} ويجب أن يكون ${RESPONSES_PER_QUESTION} بالضبط`,
      );
    }
  };

  list.forEach((qcm, i) => {
    const action = mode === "create" ? "create" : qcm?.action;
    const qcmLabel = `QCM رقم ${i + 1}${qcm?.title ? ` «${qcm.title}»` : ""}`;
    const questions = Array.isArray(qcm?.questions) ? qcm.questions : [];

    if (action === "delete" || action === "skip") return;

    // QCM جديدة بالكامل
    if (action === "create") {
      generated += questions.length;
      if (questions.length < MIN_QUESTIONS_PER_QCM) {
        errors.push(
          `${qcmLabel}: عدد الأسئلة ${questions.length} والحد الأدنى ${MIN_QUESTIONS_PER_QCM}`,
        );
      }
      questions.forEach((qu, j) =>
        checkNewResponses(qu?.responses, `${qcmLabel} - السؤال ${j + 1}`),
      );
      return;
    }

    // QCM موجودة
    if (action === "update") {
      const ex = exQcms.get(qcm.id);
      if (!ex) {
        errors.push(
          `${qcmLabel}: المعرّف (id) ${qcm.id} غير موجود في هذه الدورة`,
        );
        return;
      }
      const exQs = new Map((ex.questions || []).map((q) => [q.id, q]));
      let creates = 0;
      let deletes = 0;

      questions.forEach((qu, j) => {
        const label = `${qcmLabel} - السؤال ${j + 1}`;
        if (qu?.action === "create") {
          creates += 1;
          generated += 1;
          checkNewResponses(qu.responses, label);
        } else if (qu?.action === "delete") {
          if (exQs.has(qu.id)) deletes += 1;
          else errors.push(`${label}: معرّف السؤال ${qu.id} غير موجود`);
        } else if (qu?.action === "update") {
          const exq = exQs.get(qu.id);
          if (!exq) {
            errors.push(`${label}: معرّف السؤال ${qu.id} غير موجود`);
            return;
          }
          if (questionChanged(qu, exq)) generated += 1;

          const exR = new Map(respsOf(exq).map((r) => [r.id, r]));
          let rCreates = 0;
          let rDeletes = 0;
          (qu.responses || []).forEach((r) => {
            if (r?.action === "create") rCreates += 1;
            else if (r?.action === "delete") {
              if (exR.has(r.id)) rDeletes += 1;
              else errors.push(`${label}: معرّف الإجابة ${r.id} غير موجود`);
            } else if (r?.action === "update" && !exR.has(r.id)) {
              errors.push(`${label}: معرّف الإجابة ${r.id} غير موجود`);
            }
          });
          const finalCount = exR.size - rDeletes + rCreates;
          if (finalCount !== RESPONSES_PER_QUESTION) {
            errors.push(
              `${label}: عدد الإجابات بعد التعديل ${finalCount} ويجب أن يكون ${RESPONSES_PER_QUESTION} بالضبط`,
            );
          }
        }
      });

      // نتحقق من الحد الأدنى فقط إذا تغيّر عدد الأسئلة (حتى لا نمنع تعديل عنوان QCM قديمة)
      if (creates + deletes > 0) {
        const finalQ = exQs.size - deletes + creates;
        if (finalQ < MIN_QUESTIONS_PER_QCM) {
          errors.push(
            `${qcmLabel}: عدد الأسئلة بعد التعديل ${finalQ} والحد الأدنى ${MIN_QUESTIONS_PER_QCM}`,
          );
        }
      }
      return;
    }

    errors.push(`${qcmLabel}: قيمة action غير صالحة`);
  });

  if (generated > MAX_QUESTIONS_PER_BATCH) {
    errors.push(
      `عدد الأسئلة الجديدة أو المعدّلة ${generated} ويتجاوز الحد الأقصى ${MAX_QUESTIONS_PER_BATCH} في العملية الواحدة (مجموع كل الـ QCM). قسّمها على عدة مرات.`,
    );
  }

  return { errors, generated };
}

// ============================================================================
// QCM : dialog
// ============================================================================
function QcmJsonDialog({
  courseId,
  initial,
  mode,
  existing = NO_QCMS,
  onClose,
  onSaved,
}) {
  const { notify } = useApp();
  const [text, setText] = useState(
    initial ?? JSON.stringify({ course_id: courseId, qcms: [] }, null, 2),
  );
  const [busy, setBusy] = useState(false);

  const check = useMemo(() => {
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return { invalid: true, errors: [], generated: 0 };
    }
    return { invalid: false, ...validateQcmJson(body, mode, existing) };
  }, [text, mode, existing]);

  const submit = async (e) => {
    e.preventDefault();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return notify("JSON غير صالح", "error");
    }
    if (check.errors.length) return notify(check.errors[0], "error");
    if (!Array.isArray(body?.qcms) || body.qcms.length === 0)
      return notify("أضف QCM واحدة على الأقل", "error");

    body.course_id = Number(courseId);
    try {
      setBusy(true);
      if (mode === "create") await api.post("/courses/qcms/many", body);
      else await api.put("/courses/qcms/many", body);
      notify(mode === "create" ? "تم إضافة QCM" : "تم تحديث QCM");
      onSaved();
    } catch (err) {
      notify(errMsg(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const loadExample = () => {
    setText(
      JSON.stringify(
        mode === "create" ? exampleCreate(courseId) : exampleUpdate(courseId),
        null,
        2,
      ),
    );
  };

  const copyPrompt = async () => {
    const ok = await copyText(buildPrompt(mode, courseId, initial));
    if (ok) notify("تم نسخ البرومبت، الصقه في أداة الذكاء الاصطناعي");
    else notify("تعذّر النسخ", "error");
  };

  const shownErrors = check.errors.slice(0, 6);
  const hiddenErrors = check.errors.length - shownErrors.length;

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      fullWidth
      maxWidth="md"
      PaperProps={{ component: "form", onSubmit: submit }}
    >
      <DialogTitle fontWeight={700}>
        {mode === "create" ? "إضافة QCM (JSON)" : "تعديل QCM (JSON)"}
      </DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
        <Alert severity="info">
          {mode === "create"
            ? "الصق هيكل JSON لإضافة QCM جديدة."
            : "استخدم action: update / create / delete على كل QCM / سؤال / إجابة، ولا تضع في الـ JSON إلا ما تغيّر."}{" "}
          الشروط: حد أقصى {MAX_QUESTIONS_PER_BATCH} سؤالًا في العملية الواحدة
          (مجموع كل الـ QCM)، وكل QCM لا تقل عن {MIN_QUESTIONS_PER_QCM} أسئلة،
          وكل سؤال له {RESPONSES_PER_QUESTION} إجابات بالضبط.
        </Alert>

        <Box
          sx={{
            display: "flex",
            gap: 1,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <Button size="small" variant="outlined" onClick={loadExample}>
            تحميل مثال
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopy />}
            onClick={copyPrompt}
          >
            نسخ البرومبت
          </Button>
          <Chip
            size="small"
            color={
              check.generated > MAX_QUESTIONS_PER_BATCH ? "error" : "default"
            }
            label={`الأسئلة الجديدة/المعدّلة: ${check.generated} / ${MAX_QUESTIONS_PER_BATCH}`}
            sx={{ marginInlineStart: "auto" }}
          />
        </Box>

        {check.invalid && (
          <Alert severity="warning">
            JSON غير صالح، تحقق من الأقواس والفواصل.
          </Alert>
        )}
        {!check.invalid && check.errors.length > 0 && (
          <Alert severity="error">
            <Box component="ul" sx={{ m: 0, paddingInlineStart: "20px" }}>
              {shownErrors.map((er, i) => (
                <li key={i}>{er}</li>
              ))}
              {hiddenErrors > 0 && <li>و {hiddenErrors} أخطاء أخرى...</li>}
            </Box>
          </Alert>
        )}

        <TextField
          multiline
          minRows={14}
          value={text}
          onChange={(e) => setText(e.target.value)}
          dir="ltr"
          InputProps={{
            sx: {
              fontFamily: "monospace",
              fontSize: 13,
              direction: "ltr",
              textAlign: "left",
            },
          }}
          inputProps={{
            dir: "ltr",
            style: { direction: "ltr", textAlign: "left" },
          }}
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
          disabled={busy || check.invalid || check.errors.length > 0}
        >
          {busy ? "..." : "حفظ"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function QuestionImageButton({ question, onUploaded }) {
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("question_id", String(question.id));
    fd.append("image", file);
    try {
      setBusy(true);
      await api.post("/courses/question/image", fd);
      notify("تم رفع الصورة");
      onUploaded();
    } catch (e) {
      notify(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    try {
      setBusy(true);
      await api.delete(`/courses/question/${question.id}/image`);
      notify("تم حذف الصورة");
      onUploaded();
    } catch (e) {
      notify(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 2,
        px: 2,
      }}
    >
      {question.image && (
        <Button
          size="small"
          color="error"
          startIcon={<DeleteOutline />}
          onClick={remove}
          disabled={busy}
          sx={{ whiteSpace: "nowrap" }}
        >
          حذف الصورة
        </Button>
      )}

      <Button
        component="label"
        size="small"
        startIcon={<PhotoCamera />}
        disabled={busy}
        sx={{ whiteSpace: "nowrap" }}
      >
        {question.image ? "تغيير الصورة" : "إضافة صورة"}
        <input
          hidden
          type="file"
          accept="image/*"
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </Button>
    </Box>
  );
}

function QcmSection({ courseId, qcms, onChange, embedded }) {
  const { notify } = useApp();
  const theme = useTheme();
  const [form, setForm] = useState(null);
  const [delQcm, setDelQcm] = useState(null);
  const [delQuestion, setDelQuestion] = useState(null);
  const [delResponse, setDelResponse] = useState(null);

  const doDeleteQcm = async () => {
    const q = delQcm;
    setDelQcm(null);
    try {
      await api.delete(`/courses/qcm/${q.id}`);
      notify("تم حذف QCM");
      onChange();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const doDeleteQuestion = async () => {
    const q = delQuestion;
    setDelQuestion(null);
    try {
      await api.delete(`/courses/question/${q.id}`);
      notify("تم حذف السؤال");
      onChange();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const doDeleteResponse = async () => {
    const r = delResponse;
    setDelResponse(null);
    try {
      await api.delete(`/courses/response/${r.id}`);
      notify("تم حذف الإجابة");
      onChange();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };

  const buildUpdateJson = () =>
    JSON.stringify(
      {
        course_id: Number(courseId),
        qcms: (qcms || []).map((q) => ({
          action: "update",
          id: q.id,
          title: q.title,
          questions: (q.questions || []).map((qu) => ({
            action: "update",
            id: qu.id,
            title: qu.title,
            mutilple: qu.mutilple,
            require_image: qu.require_image,
            image: qu.image || "",
            responses: respsOf(qu).map((r) => ({
              action: "update",
              id: r.id,
              title: r.title,
              correct: r.correct,
              justification: r.justification ?? "",
            })),
          })),
        })),
      },
      null,
      2,
    );

  const Wrapper = embedded ? Box : Paper;
  const wrapperSx = embedded
    ? { display: "grid", gap: 2 }
    : {
        p: { xs: 2.5, sm: 3 },
        borderRadius: "28px",
        boxShadow: "none",
        display: "grid",
        gap: 2,
      };

  return (
    <Wrapper dir="rtl" sx={{ ...wrapperSx, textAlign: "start" }}>
      {/* flex-end في الصفحة العربية (rtl) = الأزرار على اليسار */}
      <Box
        sx={{
          display: "flex",
          justifyContent: embedded ? "flex-end" : "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        {!embedded && (
          <Typography variant="h6" fontWeight={800}>
            QCM
          </Typography>
        )}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button
            startIcon={<Add />}
            variant="contained"
            onClick={() => setForm({ mode: "create" })}
          >
            إضافة QCM
          </Button>
          {!!qcms?.length && (
            <Button
              startIcon={<EditOutlined />}
              variant="outlined"
              onClick={() =>
                setForm({ mode: "update", initial: buildUpdateJson() })
              }
            >
              تعديل (JSON)
            </Button>
          )}
        </Box>
      </Box>

      {!qcms?.length && (
        <Typography color="text.secondary">لا توجد QCM بعد.</Typography>
      )}

      {qcms?.map((q) => (
        <Accordion
          key={q.id}
          disableGutters
          elevation={0}
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: "20px !important",
            overflow: "hidden",
            "&:before": { display: "none" },
          }}
        >
          <AccordionSummary expandIcon={<ExpandMore />} sx={{ px: 2 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flex: 1,
                minWidth: 0,
              }}
            >
              <Typography fontWeight={800} sx={{ flex: 1, textAlign: "start" }}>
                {q.title}
              </Typography>
              <Chip size="small" label={`${q.questions?.length ?? 0} أسئلة`} />
              <IconButton
                size="small"
                color="error"
                aria-label="حذف QCM"
                onClick={(e) => {
                  e.stopPropagation();
                  setDelQcm(q);
                }}
                onFocus={(e) => e.stopPropagation()}
              >
                <DeleteOutline fontSize="small" />
              </IconButton>
            </Box>
          </AccordionSummary>

          <AccordionDetails sx={{ pt: 0, display: "grid", gap: 1.5 }}>
            {q.questions?.map((qu) => (
              <Box
                key={qu.id}
                sx={{
                  p: 1.5,
                  borderRadius: "14px",
                  bgcolor: "action.hover",
                  display: "grid",
                  gap: 1,
                }}
              >
                {/* question header: [image] [title + chips] [actions] */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 1.5,
                    flexWrap: "wrap",
                  }}
                >
                  {qu.image && (
                    <Box
                      component="img"
                      src={mediaUrl(qu.image)}
                      alt=""
                      sx={{
                        width: 56,
                        height: 56,
                        objectFit: "cover",
                        borderRadius: "10px",
                        border: 1,
                        borderColor: "divider",
                        flex: "none",
                      }}
                    />
                  )}
                  <Box sx={{ flex: 1, minWidth: 180, textAlign: "start" }}>
                    <Typography fontWeight={700}>{qu.title}</Typography>
                    <Box
                      sx={{
                        display: "flex",
                        gap: 0.5,
                        mt: 0.5,
                        flexWrap: "wrap",
                      }}
                    >
                      {qu.mutilple && (
                        <Chip size="small" label="اختيار متعدد" />
                      )}
                      {qu.image && (
                        <Chip size="small" color="success" label="صورة مرفقة" />
                      )}
                    </Box>
                    {qu.require_image && !qu.image && (
                      <Typography
                        variant="caption"
                        color="error"
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 0.5,
                          mt: 0.5,
                        }}
                      >
                        <WarningAmber fontSize="inherit" /> يجب إضافة صورة لهذا
                        السؤال
                      </Typography>
                    )}
                  </Box>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 0.5,
                      flexWrap: "wrap",
                    }}
                  >
                    <QuestionImageButton question={qu} onUploaded={onChange} />
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => setDelQuestion(qu)}
                      aria-label="حذف السؤال"
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>

                {/* answers: [dot] [text] [delete] */}
                {respsOf(qu).map((r) => {
                  const correct = isTrue(r.correct);
                  const hasJustification =
                    r.justification != null &&
                    String(r.justification).trim() !== "";
                  return (
                    <Box key={r.id}>
                      <Box
                        sx={{ display: "flex", alignItems: "center", gap: 1 }}
                      >
                        <Box
                          component="span"
                          sx={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            bgcolor: correct ? "success.main" : "text.disabled",
                            flex: "none",
                          }}
                        />
                        <Typography
                          sx={{
                            flex: 1,
                            textAlign: "start",
                            color: correct ? "success.dark" : "text.secondary",
                          }}
                        >
                          {r.title}
                        </Typography>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDelResponse(r)}
                          aria-label="حذف الإجابة"
                        >
                          <DeleteOutline sx={{ fontSize: 14 }} />
                        </IconButton>
                      </Box>
                      {hasJustification && (
                        <Box
                          sx={{
                            mt: 0.5,
                            p: 1,
                            borderRadius: "10px",
                            bgcolor: alpha(
                              correct
                                ? theme.palette.success.main
                                : theme.palette.error.main,
                              0.1,
                            ),
                          }}
                        >
                          <Typography
                            variant="body2"
                            color={correct ? "success.dark" : "error.dark"}
                          >
                            التبرير: {String(r.justification).trim()}
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Box>
            ))}
          </AccordionDetails>
        </Accordion>
      ))}

      {form && (
        <QcmJsonDialog
          courseId={courseId}
          mode={form.mode}
          initial={form.initial}
          existing={qcms || NO_QCMS}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            onChange();
          }}
        />
      )}
      {delQcm && (
        <Confirm
          text={`حذف QCM «${delQcm.title}» ؟`}
          onYes={doDeleteQcm}
          onClose={() => setDelQcm(null)}
        />
      )}
      {delQuestion && (
        <Confirm
          text={`حذف السؤال «${delQuestion.title}» ؟`}
          onYes={doDeleteQuestion}
          onClose={() => setDelQuestion(null)}
        />
      )}
      {delResponse && (
        <Confirm
          text={`حذف الإجابة «${delResponse.title}» ؟`}
          onYes={doDeleteResponse}
          onClose={() => setDelResponse(null)}
        />
      )}
    </Wrapper>
  );
}

// ============================================================================
// PAGE
// ============================================================================
export default function CourseDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const { state } = useLocation();
  const { notify } = useApp();
  const { matieres } = useMatieres();
  const [c, setC] = useState(state?.course || null);
  const [sources, setSources] = useState([]);
  const [qcms, setQcms] = useState([]);
  const [err, setErr] = useState(null);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [tab, setTab] = useState(0); // 0 = PDF | 1 = فيديو | 2 = QCM | 3 = موارد

  const load = useCallback(async () => {
    try {
      // GET /courses/:id ne renvoie pas `free` : on le complète avec GET /courses/me (source du statut gratuit/payant)
      const [r, mine] = await Promise.all([
        api.get(`/courses/${id}`),
        loadMyCourses(true)
          .then((d) => flattenCourses(d))
          .catch(() => []),
      ]);
      const raw = unwrap(r);
      const d = raw?.course ?? (Array.isArray(raw) ? raw[0] : raw);
      if (!d || typeof d !== "object") return;
      const fromList =
        mine.find((x) => String(x.id) === String(d.id ?? id)) ?? {};

      setC((prev) => ({
        ...(prev || {}),
        ...fromList,
        ...d,
        free: fromList.free ?? d.free ?? prev?.free,
      }));

      const merged = [
        ...(Array.isArray(d.pdf) ? d.pdf : []),
        ...(Array.isArray(d.video) ? d.video : []),
        ...(Array.isArray(d.ressource) ? d.ressource : []),
        ...(Array.isArray(d.resource) ? d.resource : []),
      ];
      const seen = new Set();
      setSources(
        merged.filter((s) => {
          if (!s || seen.has(s.id)) return false;
          seen.add(s.id);
          return true;
        }),
      );

      setQcms(Array.isArray(d.qcm) ? d.qcm : []);

      setErr(null);
    } catch (e) {
      if (!state?.course) setErr(errMsg(e));
    }
  }, [id]); // eslint-disable-line
  useEffect(() => {
    load();
  }, [load]);

  const doDelete = async () => {
    setDel(false);
    try {
      await api.delete(`/courses/${id}`);
      notify("تم حذف الدورة");
      nav("/courses", { replace: true });
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };

  const back = (
    <Button
      startIcon={<ArrowForward />}
      color="inherit"
      onClick={() => nav("/courses")}
      sx={{ justifySelf: "start" }}
    >
      العودة إلى الدورات
    </Button>
  );
  if (!c)
    return (
      <Box sx={{ display: "grid", gap: 2 }}>
        {back}
        {err ? (
          <Alert severity="error">{err}</Alert>
        ) : (
          <Skeleton
            variant="rounded"
            height={320}
            sx={{ borderRadius: "28px" }}
          />
        )}
      </Box>
    );

  const img = mediaUrl(c.image);
  const m = c.matier;
  const free = isFree(c);

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      {back}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "340px 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Box
          sx={{
            aspectRatio: "1 / 1",
            borderRadius: "28px",
            overflow: "hidden",
            border: 1,
            borderColor: "divider",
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
              sx={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
          ) : (
            <i
              className="fa-regular fa-image"
              aria-hidden="true"
              style={{ fontSize: 56 }}
            />
          )}
        </Box>

        <Paper
          sx={{
            p: { xs: 2.5, sm: 3 },
            borderRadius: "28px",
            boxShadow: "none",
            display: "grid",
            gap: 2,
          }}
        >
          <Typography variant="h4" fontWeight={800} lineHeight={1.4}>
            {c.title}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {[m?.matier, m?.filier, m?.niveau].filter(Boolean).map((t) => (
              <Chip
                key={t}
                label={t}
                sx={{
                  bgcolor: "primary.light",
                  color: "primary.dark",
                  fontWeight: 700,
                }}
              />
            ))}
            {free && <Chip color="success" label="مجانية" />}
          </Box>
          <Typography sx={{ fontWeight: 800, fontSize: 24 }}>
            {free ? "مجاني" : fmtMoney(c.price)}
          </Typography>
          {c.description && (
            <Typography
              color="text.secondary"
              sx={{ whiteSpace: "pre-wrap", lineHeight: 1.9 }}
            >
              {c.description}
            </Typography>
          )}
          {c.counts && <CourseCounts counts={c.counts} />}
          {(c.totalSales !== undefined || c.totalProfit !== undefined) && (
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <MiniStat label="إجمالي المبيعات" value={c.totalSales ?? 0} />
              <MiniStat
                label="إجمالي الأرباح"
                value={fmtMoney(c.totalProfit ?? 0)}
              />
            </Box>
          )}
          <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              startIcon={<EditOutlined />}
              onClick={() => setEdit(true)}
            >
              تعديل الدورة
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteOutline />}
              onClick={() => setDel(true)}
            >
              حذف الدورة
            </Button>
          </Box>
        </Paper>
      </Box>

      <Paper
        sx={{ borderRadius: "28px", boxShadow: "none", overflow: "hidden" }}
      >
        {/* نفس ترتيب التبويبات في تطبيق الطالب : PDF / فيديو / QCM / موارد */}
        <Tabs
          value={tab}
          onChange={(e, v) => setTab(v)}
          variant="fullWidth"
          sx={{ borderBottom: 1, borderColor: "divider" }}
        >
          <Tab label="PDF" />
          <Tab label="فيديو" />
          <Tab label="QCM" />
          <Tab label="موارد" />
        </Tabs>
        <Box sx={{ p: { xs: 2.5, sm: 3 } }}>
          {tab === 0 && (
            <SourcesSection
              courseId={c.id}
              sources={sources}
              onChange={load}
              embedded
              type="pdf"
            />
          )}
          {tab === 1 && (
            <SourcesSection
              courseId={c.id}
              sources={sources}
              onChange={load}
              embedded
              type="video"
            />
          )}
          {tab === 2 && (
            <QcmSection courseId={c.id} qcms={qcms} onChange={load} embedded />
          )}
          {tab === 3 && (
            <SourcesSection
              courseId={c.id}
              sources={sources}
              onChange={load}
              embedded
              type="ressource"
            />
          )}
        </Box>
      </Paper>

      {edit && (
        <CourseFormDialog
          course={c}
          matieres={matieres}
          onClose={() => setEdit(false)}
          onSaved={() => {
            setEdit(false);
            load();
          }}
        />
      )}
      {del && (
        <Confirm
          text={`حذف الدورة «${c.title}» ؟`}
          onYes={doDelete}
          onClose={() => setDel(false)}
        />
      )}
    </Box>
  );
}
