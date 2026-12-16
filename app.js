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

function renderHome() {
  const running = store.getRunning();
  $('#idle').hidden = !!running;
  $('#running').hidden = !running;
  if (running) {
    const [date, time] = running.split('T');
    $('#running-since').textContent = date === today() ? time : `${fmtDate(date)} ${time}`;
  }
}

$('#btn-iniciar').addEventListener('click', () => {
  const { date, time } = localParts(new Date());
  store.setRunning(`${date}T${time}`);
  renderHome();
});

$('#btn-encerrar').addEventListener('click', () => {
  const running = store.getRunning();
  if (!running) return renderHome();
  const [date, time] = running.split('T');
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
manual.date.value = today();
manual.addEventListener('submit', e => {
  e.preventDefault();
  const { date, start, end } = Object.fromEntries(new FormData(manual));
  const err = validateManual(date, start, end);
  manual.querySelector('.error').textContent = err || '';
  if (err) return;
  store.addSegments(manualToSegments(date, start, end));
  manual.start.value = manual.end.value = '';
  flash(`Plantão registrado: ${fmtDate(date)} ${start} – ${end}`);
});

// ---- summary
const range = monthRange(new Date());
$('#from').value = range.from;
$('#to').value = range.to;
$('#from').addEventListener('change', renderResumo);
$('#to').addEventListener('change', renderResumo);

function shiftMonth(delta) {
  const [y, m] = $('#from').value.split('-').map(Number);
  const r = monthRange(new Date(y, m - 1 + delta, 1));
  $('#from').value = r.from;
  $('#to').value = r.to;
  renderResumo();
}
$('#prev-month').addEventListener('click', () => shiftMonth(-1));
$('#next-month').addEventListener('click', () => shiftMonth(1));

function renderResumo() {
  const rows = inRange(store.loadEntries(), $('#from').value, $('#to').value);
  const tbody = $('#tabela tbody');
  tbody.replaceChildren(...rows.map(e => {
    const tr = document.createElement('tr');
    for (const v of [fmtDate(e.date), e.start, e.end]) tr.insertCell().textContent = v;
    tr.addEventListener('click', () => openEdit(e));
    return tr;
  }));
  $('#empty').hidden = rows.length > 0;
  const total = rows.reduce((s, e) => s + minutes(e.start, e.end), 0);
  $('#total').textContent = rows.length ? `Total: ${fmtDuration(total)} · ${rows.length} plantões` : '';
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
