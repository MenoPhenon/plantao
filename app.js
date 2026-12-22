import {
  splitShift, manualToSegments, validateManual, localParts, minutes,
  fmtDuration, fmtDate, weekday, monthRange, inRange, skyAt,
} from './logic.js';
import * as store from './store.js';

const $ = sel => document.querySelector(sel);
const today = () => localParts(new Date()).date;

// ---- navigation
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
function show(view) {
  document.querySelectorAll('nav button').forEach(b =>
    b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  document.body.dataset.view = view;
  $('#view-registrar').hidden = view !== 'registrar';
  $('#view-resumo').hidden = view !== 'resumo';
  view === 'resumo' ? renderResumo() : renderHome();
}

// ---- sky
const SVG = 'http://www.w3.org/2000/svg';
const add = (parent, tag, attrs) => {
  const el = parent.appendChild(document.createElementNS(SVG, tag));
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
};
for (let i = 0; i < 60; i++) add($('#stars'), 'circle', {
  cx: `${Math.random() * 100}%`, cy: `${Math.random() * 100}%`, r: .5 + Math.random() * 1.1,
  opacity: .35 + Math.random() * .6, class: i % 5 ? '' : 'tw', style: `animation-delay:${i % 7 * .5}s`,
});
for (let i = 0; i < 18; i++) add($('#building'), 'rect', {
  x: 260 + i % 3 * 19, y: 70 + Math.floor(i / 3) * 21, width: 12, height: 13, rx: 2, class: i === 4 ? 'win lamp' : 'win',
});

function paintSky() {
  const now = new Date(), { phase, orb, t } = skyAt(now.getHours() + now.getMinutes() / 60);
  document.body.dataset.sky = phase;
  document.body.toggleAttribute('data-on', !!store.getRunning());
  const el = $('.orb');
  el.classList.toggle('sun', orb === 'sun');
  el.style.setProperty('--t', t);
  el.style.setProperty('--lift', Math.sin(Math.PI * t));
  $('meta[name="theme-color"]').content = getComputedStyle(document.body).getPropertyValue('--s1').trim();
}

// ---- home
let flashTimer;
function flash(msg) {
  $('#flash').textContent = msg;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => ($('#flash').textContent = ''), 4000);
}

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const pad = n => String(n).padStart(2, '0');
const hours = rows => fmtDuration(rows.reduce((s, e) => s + minutes(e.start, e.end), 0)).replace(':', 'h ');
let ticker;

function renderHome() {
  const running = store.getRunning(), now = new Date();
  paintSky();
  $('#idle').hidden = !!running;
  $('#running').hidden = $('#elapsed').hidden = !running;
  clearInterval(ticker);
  if (running) {
    const [date, t] = running.split('T'), time = t.slice(0, 5);
    $('#title').textContent = 'Em plantão';
    $('#subtitle').textContent = `desde ${date === today() ? '' : fmtDate(date) + ' '}${time}`;
    const tick = () => {
      const s = Math.max(0, Math.floor((Date.now() - new Date(running)) / 1000)); // no timezone suffix, so it parses as local time
      $('#el-hm').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}`;
      $('#el-s').textContent = pad(s % 60);
    };
    tick();
    ticker = setInterval(tick, 1000);
  } else {
    const h = now.getHours(), { from, to } = monthRange(now), rows = inRange(store.loadEntries(), from, to);
    $('#title').textContent = h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite';
    $('#subtitle').textContent = `${weekday(today())}, ${now.getDate()} ${MESES[now.getMonth()].slice(0, 3).toLowerCase()}`;
    $('#month-label').textContent = MESES[now.getMonth()];
    $('#month-total').textContent = hours(rows);
    $('#month-count').textContent = rows.length;
  }
}

$('#btn-iniciar').addEventListener('click', () => {
  const d = new Date(), { date, time } = localParts(d);
  store.setRunning(`${date}T${time}:${pad(d.getSeconds())}`); // seconds only feed the on-screen timer
  renderHome();
});

$('#btn-encerrar').addEventListener('click', () => {
  const running = store.getRunning();
  if (!running) return renderHome();
  const [date, t] = running.split('T'), time = t.slice(0, 5);
  const now = localParts(new Date());
  const segs = splitShift(date, time, now.date, now.time);
  store.addSegments(segs);
  store.setRunning(null);
  renderHome();
  flash(segs.length ? `Plantão registrado: ${time} – ${now.time}` : 'Plantão com menos de 1 minuto, não registrado.');
});

$('#btn-cancelar').addEventListener('click', () => {
  if (!confirm('Cancelar este plantão sem registrar?')) return;
  store.setRunning(null);
  renderHome();
});

const manual = $('#form-manual');
$('#btn-manual').addEventListener('click', () => {
  manual.reset();
  manual.date.value = today();
  manual.querySelector('.error').textContent = '';
  $('#dlg-manual').showModal();
});
manual.addEventListener('submit', ev => {
  if (ev.submitter?.value === 'close') return;
  const { date, start, end } = Object.fromEntries(new FormData(manual));
  const err = validateManual(date, start, end);
  manual.querySelector('.error').textContent = err || '';
  if (err) return ev.preventDefault();
  store.addSegments(manualToSegments(date, start, end));
  renderHome();
  flash(`Plantão registrado: ${fmtDate(date)} ${start} – ${end}`);
});

// ---- summary
const range = monthRange(new Date());
$('#from').value = range.from;
$('#to').value = range.to;
$('#from').addEventListener('change', renderResumo);
$('#to').addEventListener('change', renderResumo);

function shiftMonth(delta) {
  const [y, m] = ($('#from').value || today()).split('-').map(Number);
  const r = monthRange(new Date(y, m - 1 + delta, 1));
  $('#from').value = r.from;
  $('#to').value = r.to;
  renderResumo();
}
$('#period-label').addEventListener('click', ev => {
  $('#range').hidden = !$('#range').hidden;
  ev.currentTarget.setAttribute('aria-expanded', String(!$('#range').hidden));
});
$('#prev-month').addEventListener('click', () => shiftMonth(-1));
$('#next-month').addEventListener('click', () => shiftMonth(1));

function renderResumo() {
  const from = $('#from').value, to = $('#to').value;
  const rows = inRange(store.loadEntries(), from, to);
  const [y, m] = (from || today()).split('-').map(Number);
  const whole = monthRange(new Date(y, m - 1, 1));
  $('#period-label').textContent = from === whole.from && to === whole.to
    ? `${MESES[m - 1]} ${y}`
    : `${from ? fmtDate(from) : '…'} – ${to ? fmtDate(to) : '…'}`;
  const tbody = $('#tabela tbody');
  tbody.replaceChildren(...rows.map(e => {
    const tr = document.createElement('tr');
    for (const v of [fmtDate(e.date), e.start, e.end]) tr.insertCell().textContent = v;
    tr.addEventListener('click', () => openEdit(e));
    return tr;
  }));
  $('#empty').hidden = rows.length > 0;
  $('#btn-rh').hidden = !rows.length;
  $('#total').textContent = hours(rows);
  $('#total-label').textContent = `Total de ${rows.length} registro${rows.length === 1 ? '' : 's'}`;
}

// ---- edit dialog
const dlg = $('#dlg'), edit = $('#form-edit');
let editing;
function openEdit(e) {
  editing = e;
  $('#dlg-info').textContent = `${fmtDate(e.date)} (${weekday(e.date)}) · duração ${fmtDuration(minutes(e.start, e.end))}`;
  edit.date.value = e.date;
  edit.start.value = e.start;
  edit.end.value = e.end;
  edit.querySelector('.error').textContent = '';
  dlg.showModal();
}
edit.addEventListener('submit', ev => {
  const action = ev.submitter?.value;
  if (action === 'delete') {
    if (!confirm('Excluir este plantão?')) return ev.preventDefault();
    store.deleteEntry(editing.id);
  } else if (action === 'save') {
    const { date, start, end } = Object.fromEntries(new FormData(edit));
    const err = validateManual(date, start, end);
    edit.querySelector('.error').textContent = err || '';
    if (err) return ev.preventDefault();
    // re-split so an edit that now crosses midnight still becomes one row per day
    store.replaceEntry(editing.id, manualToSegments(date, start, end));
  }
  renderResumo();
});

function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); // Safari loses the blob if revoked immediately
}

// ---- image for HR: only the three columns they receive, laid out like the old spreadsheet
function drawTable(rows) {
  const W = 900, H = 76, P = 30, lines = [['DATA', 'HORA INICIAL', 'HORA FINAL'], ...rows.map(e => [fmtDate(e.date), e.start, e.end])];
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), col = (W - 2 * P) / 3;
  canvas.width = W;
  canvas.height = lines.length * H + 2 * P;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, canvas.height);
  g.fillStyle = '#e6edf2';
  g.fillRect(P, P, W - 2 * P, H);
  g.strokeStyle = '#9fb0bd';
  g.lineWidth = 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((cells, r) => cells.forEach((text, c) => {
    g.strokeRect(P + c * col, P + r * H, col, H);
    g.fillStyle = '#12273c';
    g.font = r ? '36px system-ui, sans-serif' : 'bold 28px system-ui, sans-serif';
    g.fillText(text, P + (c + .5) * col, P + (r + .5) * H + 2);
  }));
  return canvas;
}

$('#btn-rh').addEventListener('click', async () => {
  const from = $('#from').value, to = $('#to').value;
  const blob = await new Promise(r => drawTable(inRange(store.loadEntries(), from, to)).toBlob(r, 'image/png'));
  const file = new File([blob], `plantoes-${from}-a-${to}.png`, { type: 'image/png' });
  if (!navigator.canShare?.({ files: [file] })) return download(file);
  try {
    await navigator.share({ files: [file] });
  } catch (err) {
    if (err.name !== 'AbortError') download(file); // AbortError: the user closed the share sheet
  }
});

// ---- backup
$('#btn-export').addEventListener('click', () =>
  download(new File([store.backupText()], `plantoes-${today()}.json`, { type: 'application/json' })));
$('#btn-import').addEventListener('click', () => $('#file-import').click());
$('#file-import').addEventListener('change', async ev => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file || !confirm('Importar vai substituir todos os plantões atuais pelos do arquivo. Continuar?')) return;
  try {
    store.restore(await file.text());
    renderResumo();
    alert('Backup importado.');
  } catch (err) {
    alert(err.message + '. Nada foi alterado.');
  }
});

// ---- start
document.addEventListener('visibilitychange', () => document.hidden || renderHome());
setInterval(paintSky, 60000);
store.requestPersist();
renderHome();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
