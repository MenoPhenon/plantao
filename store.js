import { parseBackup } from './logic.js';

const KEY = 'plantao.entries', RUN = 'plantao.running';

export const loadEntries = () => JSON.parse(localStorage.getItem(KEY) || '[]');
export const saveEntries = entries => localStorage.setItem(KEY, JSON.stringify(entries));
export const addSegments = segs =>
  saveEntries([...loadEntries(), ...segs.map(s => ({ id: crypto.randomUUID(), ...s }))]);
export const updateEntry = entry => saveEntries(loadEntries().map(e => (e.id === entry.id ? entry : e)));
export const deleteEntry = id => saveEntries(loadEntries().filter(e => e.id !== id));
export const replaceEntry = (id, segs) => // one write, so a failure can't lose the original row
  saveEntries([...loadEntries().filter(e => e.id !== id), ...segs.map(s => ({ id: crypto.randomUUID(), ...s }))]);

export const getRunning = () => localStorage.getItem(RUN);
export const setRunning = ts => (ts ? localStorage.setItem(RUN, ts) : localStorage.removeItem(RUN));

export const backupText = () => JSON.stringify({ app: 'plantao', version: 1, entries: loadEntries() }, null, 1);
export const restore = text => saveEntries(parseBackup(text)); // parse throws before anything is overwritten
export const requestPersist = () => navigator.storage?.persist?.();
