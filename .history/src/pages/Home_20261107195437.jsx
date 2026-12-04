import { useContext, useEffect, useState } from 'react';
import { Grid, Paper, Typography, Alert, Box, Skeleton, Table, TableHead, TableBody, TableRow, TableCell } from '@mui/material';
import { api, unwrap, errMsg } from '../api';
import { ModeCtx } from '../ctx';

// Design tokens (theme-aware). `mode` is the current palette mode.
const tokensFor = mode => {
  const dark = mode === 'dark';
  return {
    CARD_BORDER: dark ? '#2E2A42' : '#E5E3F0',
    TITLE_COLOR: dark ? '#A5A1BC' : '#64748B',
    VALUE_COLOR: dark ? '#F1EFFA' : '#1E2A4A',
  };
};

// Per-card accent palettes: tint background + icon color, per mode.
const ACCENTS = {
  light: {
    GREEN: { bg: '#E7F7EE', color: '#16A34A' },
    BLUE: { bg: '#E6F0FF', color: '#2563EB' },
    PURPLE: { bg: '#F0EAFF', color: '#7047E8' },
    ORANGE: { bg: '#FFF2E2', color: '#EA8C00' },
    CYAN: { bg: '#E2F7FA', color: '#0891B2' },
    PINK: { bg: '#FDE9F3', color: '#DB2777' },
    RED: { bg: '#FDECEC', color: '#DC2626' },
    INDIGO: { bg: '#EAEDFF', color: '#4F46E5' },
    TEAL: { bg: '#E3F6F0', color: '#0D9488' },
    AMBER: { bg: '#FFF8E1', color: '#B45309' },
  },
  dark: {
    GREEN: { bg: 'rgba(22,163,74,.16)', color: '#4ADE80' },
    BLUE: { bg: 'rgba(37,99,235,.18)', color: '#60A5FA' },
    PURPLE: { bg: 'rgba(112,71,232,.22)', color: '#A78BFA' },
    ORANGE: { bg: 'rgba(234,140,0,.18)', color: '#FBBF24' },
    CYAN: { bg: 'rgba(8,145,178,.18)', color: '#22D3EE' },
    PINK: { bg: 'rgba(219,39,119,.18)', color: '#F472B6' },
    RED: { bg: 'rgba(220,38,38,.18)', color: '#F87171' },
    INDIGO: { bg: 'rgba(79,70,229,.2)', color: '#818CF8' },
    TEAL: { bg: 'rgba(13,148,136,.18)', color: '#2DD4BF' },
    AMBER: { bg: 'rgba(180,83,9,.2)', color: '#FCD34D' },
  },
};

// Shared card styles (theme paper, radius, thin border, no shadow).
const cardSx = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  gap: { xs: 1.5, sm: 2.5 },
  height: '100%',
  p: { xs: '20px', sm: '22px 26px' },
  bgcolor: 'background.paper',
  borderRadius: '28px',
  border: 1,
  borderColor: 'divider',
  boxShadow: 'none',
  minHeight: 132,
};

// Arabic label, optional Arabic unit, and accent key for each statistic key.
const STAT_META = {
  totalCoursesSales:  { label: 'مبيعات الدورات',   icon: 'fa-solid fa-cart-shopping',   accent: 'BLUE' },
  totalPacksSales:    { label: 'مبيعات الحزم',     icon: 'fa-solid fa-box-open',        accent: 'ORANGE' },
  totalSales:         { label: 'إجمالي المبيعات',  icon: 'fa-solid fa-chart-line',      accent: 'PURPLE' },
  coursesProfit:      { label: 'أرباح الدورات',    unit: 'دج',     icon: 'fa-solid fa-book',     accent: 'TEAL' },
  packsProfit:        { label: 'أرباح الحزم',      unit: 'دج',     icon: 'fa-solid fa-box-open', accent: 'AMBER' },
  totalMoneyProfit:   { label: 'إجمالي الأرباح',   unit: 'دج',     icon: 'fa-solid fa-wallet',   accent: 'GREEN' },
  coursesCount:       { label: 'الدورات',          unit: 'دورة',   icon: 'fa-solid fa-book',            accent: 'BLUE' },
  totalCourses:       { label: 'إجمالي الدورات',   unit: 'دورة',   icon: 'fa-solid fa-book',            accent: 'BLUE' },
  courses:            { label: 'الدورات',          unit: 'دورة',   icon: 'fa-solid fa-book',            accent: 'BLUE' },
  packsCount:         { label: 'الحزم',            unit: 'حزمة',   icon: 'fa-solid fa-box-open',        accent: 'ORANGE' },
  totalPacks:         { label: 'إجمالي الحزم',     unit: 'حزمة',   icon: 'fa-solid fa-box-open',        accent: 'ORANGE' },
  packs:              { label: 'الحزم',            unit: 'حزمة',   icon: 'fa-solid fa-box-open',        accent: 'ORANGE' },
  totalLives:         { label: 'إجمالي البث المباشر', unit: 'بث',  icon: 'fa-regular fa-circle-play',   accent: 'PINK' },
  totalSubscribers:   { label: 'إجمالي المشتركين', unit: 'مشترك',  icon: 'fa-regular fa-user',          accent: 'CYAN' },
  totalRevenue:       { label: 'إجمالي الإيرادات', unit: 'دج',     icon: 'fa-solid fa-wallet',          accent: 'GREEN' },
  revenue:            { label: 'الإيرادات',        unit: 'دج',     icon: 'fa-solid fa-wallet',          accent: 'GREEN' },
  jalsatCount:        { label: 'الجلسات',          unit: 'جلسة',   icon: 'fa-regular fa-calendar-days', accent: 'PURPLE' },
  allowedModulesCount: { label: 'المواد المسموحة', unit: 'مادة',   icon: 'fa-solid fa-book-open',       accent: 'BLUE' },
  livesCount:         { label: 'البث المباشر',     unit: 'بث',     icon: 'fa-regular fa-circle-play',   accent: 'PINK' },
  subscribersCount:   { label: 'المشتركون',        unit: 'مشترك',  icon: 'fa-regular fa-user',          accent: 'CYAN' },
  totalProfit:        { label: 'إجمالي الأرباح',   unit: 'دج',     icon: 'fa-solid fa-wallet',          accent: 'GREEN' },
  totalJalsas:     { label: 'إجمالي الجلسات',     unit: 'جلسة',  icon: 'fa-regular fa-calendar-days', accent: 'PURPLE' },
  total:           { label: 'الإجمالي',           icon: 'fa-regular fa-chart-bar', accent: 'INDIGO' },
  jalsas:          { label: 'الجلسات',            unit: 'جلسة',  icon: 'fa-regular fa-calendar-days', accent: 'PURPLE' },
  totalUsers:      { label: 'إجمالي المستخدمين',  unit: 'مستخدم', icon: 'fa-regular fa-user', accent: 'CYAN' },
  users:           { label: 'المستخدمون',         unit: 'مستخدم', icon: 'fa-regular fa-user', accent: 'CYAN' },
  usersCount:      { label: 'عدد المستخدمين',     unit: 'مستخدم', icon: 'fa-regular fa-user', accent: 'CYAN' },
  totalStudents:   { label: 'إجمالي الطلبة',      unit: 'طالب',  icon: 'fa-solid fa-user-graduate', accent: 'TEAL' },
  students:        { label: 'الطلبة',             unit: 'طالب',  icon: 'fa-solid fa-user-graduate', accent: 'TEAL' },
  totalMentors:    { label: 'إجمالي الموجهين',    unit: 'موجّه', icon: 'fa-solid fa-chalkboard-user', accent: 'INDIGO' },
  mentors:         { label: 'الموجهون',           unit: 'موجّه', icon: 'fa-solid fa-chalkboard-user', accent: 'INDIGO' },
  totalQuestions:  { label: 'إجمالي الأسئلة',     unit: 'سؤال',  icon: 'fa-regular fa-circle-question', accent: 'BLUE' },
  questions:       { label: 'الأسئلة',            unit: 'سؤال',  icon: 'fa-regular fa-circle-question', accent: 'BLUE' },
  totalAnswers:    { label: 'إجمالي الإجابات',    unit: 'إجابة', icon: 'fa-regular fa-comments', accent: 'TEAL' },
  answers:         { label: 'الإجابات',           unit: 'إجابة', icon: 'fa-regular fa-comments', accent: 'TEAL' },
  totalSessions:   { label: 'إجمالي الجلسات',     unit: 'جلسة',  icon: 'fa-regular fa-calendar-days', accent: 'PURPLE' },
  completedJalsas: { label: 'الجلسات المكتملة',   unit: 'جلسة',  icon: 'fa-regular fa-circle-check', accent: 'GREEN' },
  pendingJalsas:   { label: 'الجلسات المعلّقة',   unit: 'جلسة',  icon: 'fa-regular fa-hourglass-half', accent: 'AMBER' },
  cancelledJalsas: { label: 'الجلسات الملغاة',    unit: 'جلسة',  icon: 'fa-regular fa-circle-xmark', accent: 'RED' },
  averageRating:   { label: 'متوسط التقييم',      icon: 'fa-regular fa-star', accent: 'AMBER' },
  rating:          { label: 'التقييم',            icon: 'fa-regular fa-star', accent: 'AMBER' },
  totalReviews:    { label: 'إجمالي التقييمات',   unit: 'تقييم', icon: 'fa-regular fa-star', accent: 'AMBER' },
  totalBadges:     { label: 'إجمالي الشارات',     unit: 'شارة',  icon: 'fa-solid fa-award', accent: 'ORANGE' },
  badges:          { label: 'الشارات',            unit: 'شارة',  icon: 'fa-solid fa-award', accent: 'ORANGE' },
  totalPoints:     { label: 'إجمالي النقاط',      unit: 'نقطة',  icon: 'fa-regular fa-gem', accent: 'PURPLE' },
  points:          { label: 'النقاط',             unit: 'نقطة',  icon: 'fa-regular fa-gem', accent: 'PURPLE' },
  totalReports:    { label: 'إجمالي البلاغات',    unit: 'بلاغ',  icon: 'fa-regular fa-flag', accent: 'RED' },
  reports:         { label: 'البلاغات',           unit: 'بلاغ',  icon: 'fa-regular fa-flag', accent: 'RED' },
  activeUsers:     { label: 'المستخدمون النشطون', unit: 'مستخدم', icon: 'fa-regular fa-user', accent: 'GREEN' },
  newUsers:        { label: 'المستخدمون الجدد',   unit: 'مستخدم', icon: 'fa-regular fa-user', accent: 'CYAN' },
};

const prettyKey = k => k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).trim();

function metaFor(key, accents) {
  const base = STAT_META[key] || { label: prettyKey(key), icon: 'fa-regular fa-chart-bar', accent: 'INDIGO' };
  return { ...base, ...accents[base.accent || 'INDIGO'] };
}

// Shimmer skeleton cards matching the reference layout.
function ShimmerCards() {
  return (
    <Grid container spacing={2.5}>
      {Array.from({ length: 6 }).map((_, i) => (
        <Grid item xs={12} sm={6} md={4} key={i}>
          <Paper sx={cardSx}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1.5, minWidth: 0 }}>
              <Skeleton variant="text" width="65%" height={24} sx={{ alignSelf: 'flex-end' }} />
              <Skeleton variant="text" width="45%" height={44} sx={{ alignSelf: 'flex-end' }} />
            </Box>
            <Skeleton variant="rounded" width={80} height={80} sx={{ borderRadius: '22px', flex: 'none' }} />
          </Paper>
        </Grid>
      ))}
    </Grid>
  );
}


// Colonnes connues d'une liste d'objets ; les clés *_id sont masquées.
const COL_LABELS = { id: '#ID', matier: 'المادة', filier: 'الشعبة', niveau: 'المستوى', name: 'الاسم' };
function ListTable({ title, rows, tokens, accents }) {
  const { CARD_BORDER, TITLE_COLOR, VALUE_COLOR } = tokens;
  const cols = rows.length ? Object.keys(rows[0]).filter(c => !/_?id$/i.test(c) || c === 'id') : [];
  const cell = (r, c) => (typeof r[c] === 'object' && r[c] !== null ? (r[c].name ?? JSON.stringify(r[c])) : String(r[c] ?? '—'));
  return (
    <Paper sx={{ borderRadius: '28px', border: 1, borderColor: 'divider', boxShadow: 'none', overflow: 'auto' }}>
      <Box sx={{ p: 2.5, pb: 1 }}><Typography sx={{ fontWeight: 800, color: VALUE_COLOR, fontSize: 18 }}>{title}</Typography></Box>
      <Table>
        <TableHead><TableRow sx={{ '& th': { borderBottom: `1px solid ${CARD_BORDER}` } }}>
          {cols.map(c => <TableCell key={c} sx={{ fontWeight: 700, color: TITLE_COLOR }}>{COL_LABELS[c] || prettyKey(c)}</TableCell>)}
        </TableRow></TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.id ?? i} sx={{ '& td': { borderBottom: `1px solid ${CARD_BORDER}`, py: 1.5 } }}>
              {cols.map(c => <TableCell key={c} sx={c === 'id' ? { fontWeight: 700, color: accents.PURPLE.color } : { color: VALUE_COLOR }}>{c === 'id' ? '#' : ''}{cell(r, c)}</TableCell>)}
            </TableRow>))}
          {!rows.length && <TableRow><TableCell colSpan={3} align="center" sx={{ color: TITLE_COLOR, borderBottom: 'none', py: 3 }}>لا توجد بيانات.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </Paper>
  );
}

// One statistic card, laid out right-to-left like the reference.
function StatCard({ label, value, unit, icon, bg, color, tokens }) {
  const { TITLE_COLOR, VALUE_COLOR } = tokens;
  return (
    <Paper sx={cardSx}>
      <Box
        sx={{
          width: { xs: 64, sm: 72, md: 80 },
          height: { xs: 64, sm: 72, md: 80 },
          flex: 'none',
          borderRadius: '22px',
          bgcolor: bg,
          color,
          display: 'grid',
          placeItems: 'center',
          fontSize: { xs: 26, sm: 30, md: 34 },
        }}
      >
        <i className={icon} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          sx={{ color: TITLE_COLOR, fontWeight: 700, fontSize: { xs: 14, sm: 15, md: 16 }, mb: 0.5 }}
        >
          {label}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, flexDirection: 'row' }}>
          <Typography
            sx={{
              color: VALUE_COLOR,
              fontSize: { xs: 30, sm: 36, md: 40 },
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: '-0.5px',
            }}
          >
            {value}
          </Typography>
          {unit && (
            <Typography sx={{ color: VALUE_COLOR, fontSize: { xs: 14, sm: 16, md: 17 }, fontWeight: 600, lineHeight: 1.05 }}>
              {unit}
            </Typography>
          )}
        </Box>
      </Box>
      
    </Paper>
  );
}

// Module-level cache so switching tabs doesn't refetch and re-shimmer.
const cache = { d: null };

export default function Home() {
  const { mode } = useContext(ModeCtx);
  const tokens = tokensFor(mode);
  const accents = ACCENTS[mode] || ACCENTS.light;
  const [d, setD] = useState(cache.d);
  const [err, setErr] = useState();
  useEffect(() => {
    if (cache.d === null) {
      api.get('/teachers/statistique')
        .then(r => { cache.d = unwrap(r); setD(cache.d); })
        .catch(e => setErr(errMsg(e)));
    }
  }, []);

  if (err) return <Alert severity="error">{err}</Alert>;

  const title = (
    <Box mb={3}>
      <Typography variant="h5" fontWeight={700}>الإحصائيات</Typography>
      <Typography variant="body2" color="text.secondary" mt={0.5}>نظرة سريعة على نشاطك التعليمي</Typography>
    </Box>
  );

  if (!d) return (
    <>
      {title}
      <ShimmerCards />
    </>
  );

  const entries = Object.entries(Array.isArray(d) ? { items: d } : d)
    // Hide the "success" flag card and any boolean values.
    .filter(([k, v]) => k.toLowerCase() !== 'success' && typeof v !== 'boolean');

  return (
    <>
      {title}
      <Grid container spacing={2.5}>
        {entries.map(([k, v]) => {
          const prim = v === null || typeof v !== 'object';
          const meta = metaFor(k, accents);
          return (
            <Grid item xs={12} sm={prim ? 6 : 12} md={prim ? 4 : 12} key={k}>
              {prim ? (
                <StatCard label={meta.label} value={String(v ?? 0)} unit={meta.unit} icon={meta.icon} bg={meta.bg} color={meta.color} tokens={tokens} />
              ) : (
                Array.isArray(v) && (!v.length || typeof v[0] === 'object')
                  ? <ListTable title={v[0]?.matier !== undefined ? 'المواد التي تدرّسها' : meta.label} rows={v} tokens={tokens} accents={accents} />
                  : <Paper sx={cardSx}><pre style={{ margin: 0, fontSize: 12, overflow: 'auto', width: '100%' }}>{JSON.stringify(v, null, 2)}</pre></Paper>
              )}
            </Grid>
          );
        })}
      </Grid>

    </>
  );
}