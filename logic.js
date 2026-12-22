const pad = n => String(n).padStart(2, '0');
const dateStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const nextDay = s => { const d = parseDate(s); d.setDate(d.getDate() + 1); return dateStr(d); };

// Splits a shift into one segment per day: the first ends 23:59, the next start 00:00.
export function splitShift(startDate, start, endDate, end) {
  const out = [];
  let date = startDate, s = start;
  while (date < endDate) {
    if (s < '23:59') out.push({ date, start: s, end: '23:59' }); // skips empty 23:59–23:59 head
    date = nextDay(date); s = '00:00';
  }
  if (s < end) out.push({ date, start: s, end }); // skips empty tail (e.g. ended at 00:00)
  return out;
}

export const manualToSegments = (date, start, end) =>
  splitShift(date, start, end <= start ? nextDay(date) : date, end);

export function validateManual(date, start, end) {
  if (!date || !start || !end) return 'Preencha data, hora inicial e hora final.';
  if (start === end) return 'A hora final precisa ser diferente da inicial.';
  return null;
}

export const localParts = d => ({ date: dateStr(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` });

const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const minutes = (start, end) => toMin(end) - toMin(start);
export const fmtDuration = min => `${Math.floor(min / 60)}:${pad(min % 60)}`;

export const fmtDate = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
export const weekday = s => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][parseDate(s).getDay()];

export const monthRange = d => ({
  from: dateStr(new Date(d.getFullYear(), d.getMonth(), 1)),
  to: dateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
});

export const inRange = (entries, from, to) =>
  entries.filter(e => e.date >= from && e.date <= to)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export function parseBackup(text) {
  const fail = () => { throw new Error('Arquivo de backup inválido'); };
  let data;
  try { data = JSON.parse(text); } catch { fail(); }
  if (data?.app !== 'plantao' || !Array.isArray(data.entries)) fail();
  for (const e of data.entries)
    if (typeof e?.id !== 'string' || !DATE.test(e.date) || !TIME.test(e.start) || !TIME.test(e.end)) fail();
  return data.entries;
}

// hour: 0–24 (fractional). t is how far the sun/moon has travelled, from rise (0) to set (1).
export function skyAt(hour) {
  const phase = hour < 5 || hour >= 19 ? 'night' : hour < 7 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
  const sun = hour >= 6 && hour < 18;
  return { phase, orb: sun ? 'sun' : 'moon', t: sun ? (hour - 6) / 12 : ((hour + 6) % 24) / 12 };
}
