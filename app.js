import {
  splitShift, manualToSegments, validateManual, localParts, minutes,
  fmtDuration, fmtDate, weekday, monthRange, inRange,
} from './logic.js';
import * as store from './store.js';

const $ = sel => document.querySelector(sel);
const today = () => localParts(new Date()).date;

// ---- navigation
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
function show(view) {
  document.querySelectorAll('nav button').forEach(b =>
    b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#view-registrar').hidden = view !== 'registrar';
  $('#view-resumo').hidden = view !== 'resumo';
  view === 'resumo' ? renderResumo() : renderHome();
}

// ---- home
let flashTimer;
function flash(msg) {
  $('#flash').textContent = msg;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => ($('#flash').textContent = ''), 4000);
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = n => String(n).padStart(2, '0');
let ticker;

function renderHome() {
  const running = store.getRunning();
  $('#idle').hidden = !!running;
  $('#running').hidden = !running;
  $('#dot').classList.toggle('on', !!running);
  $('#status-text').textContent = running ? 'Em plantão' : 'Livre';
  $('#today').textContent = fmtDate(today()).replace('/', '.');
  clearInterval(ticker);
  if (running) {
    const [date, t] = running.split('T'), time = t.slice(0, 5);
    $('#running-since').textContent = `início ${date === today() ? '' : fmtDate(date) + ' '}${time}`;
    const tick = () => {
      const s = Math.max(0, Math.floor((Date.now() - new Date(running)) / 1000)); // 'YYYY-MM-DDTHH:MM' parses as local time
      $('#elapsed').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    };
    tick();
    ticker = setInterval(tick, 1000);
  } else {
    const now = new Date(), { from, to } = monthRange(now);
    const rows = inRange(store.loadEntries(), from, to);
    $('#month-label').textContent = MESES[now.getMonth()];
    $('#month-total').textContent = fmtDuration(rows.reduce((s, e) => s + minutes(e.start, e.end), 0));
    $('#month-count').textContent = pad(rows.length);
  }
}

$('#btn-iniciar').addEventListener('click', () => {
  const d = new Date(), { date, time } = localParts(d);
  store.setRunning(`${date}T${time}:${pad(d.getSeconds())}`); // seconds only feed the on-screen timer
  manual.hidden = true;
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
  manual.date.value ||= today();
  manual.hidden = false;
  manual.start.focus();
});
$('#btn-manual-close').addEventListener('click', () => (manual.hidden = true));
manual.addEventListener('submit', e => {
  e.preventDefault();
  const { date, start, end } = Object.fromEntries(new FormData(manual));
  const err = validateManual(date, start, end);
  manual.querySelector('.error').textContent = err || '';
  if (err) return;
  store.addSegments(manualToSegments(date, start, end));
  manual.start.value = manual.end.value = '';
  manual.hidden = true;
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
    ? `${MESES[m - 1].toUpperCase()} ${y}`
    : `${from ? fmtDate(from) : '…'} – ${to ? fmtDate(to) : '…'}`;
  const tbody = $('#tabela tbody');
  tbody.replaceChildren(...rows.map(e => {
    const tr = document.createElement('tr');
    for (const v of [fmtDate(e.date), e.start, e.end]) tr.insertCell().textContent = v;
    tr.addEventListener('click', () => openEdit(e));
    return tr;
  }));
  $('#empty').hidden = rows.length > 0;
  const total = rows.reduce((s, e) => s + minutes(e.start, e.end), 0);
  $('#total').textContent = fmtDuration(total);
  $('#total-label').textContent = `total · ${rows.length} registro${rows.length === 1 ? '' : 's'}`;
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

// ---- backup
$('#btn-export').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([store.backupText()], { type: 'application/json' }));
  a.download = `plantoes-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); // Safari loses the blob if revoked immediately
});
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
store.requestPersist();
renderHome();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
