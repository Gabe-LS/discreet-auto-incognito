import { parseEntry, normalizeList, countEntries, sortList, redundancies, compileKeys, matchesKeys, importHashKey, hashOf } from '../lib.js';
import { createVault, unlock, changePassword, seal, open, exportPrivate, importPrivate } from './vault.js';

const $ = (id) => document.getElementById(id);
const store = chrome.storage.local;
const session = chrome.storage.session; // memory only: never on disk, wiped when Chrome quits
const UNLOCK_TTL = 5 * 60 * 1000;       // stay unlocked for 5 minutes after the last activity

// Plaintext entries and the private key live only in this page's memory while unlocked.
const state = { ready: false, privateKey: null, entries: [] };
let dirty = false;

// ---------- helpers ----------

let toastTimer;
function say(text, kind = 'ok') {
  const el = $('toast');
  el.textContent = text;
  el.className = kind;
  if (el.matches(':popover-open')) el.hidePopover(); // re-show so it stacks above any open dialog
  el.showPopover();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.hidePopover(), kind === 'error' ? 7000 : 3500);
}
$('toast').addEventListener('click', () => $('toast').hidePopover());

function invalidLines(lines) {
  const bad = [];
  lines.forEach((l, i) => {
    const p = parseEntry(l);
    if (p?.type === 'invalid') bad.push(`Line ${i + 1}: ${p.error}`);
  });
  return bad;
}

const reject = (prefix, bad) => say(`${prefix} ${bad.slice(0, 3).join(' ')}${bad.length > 3 ? ` +${bad.length - 3} more.` : ''}`, 'error');

async function hashesFor(lines, hkey) {
  const key = await importHashKey(hkey);
  const parsed = lines.map(parseEntry).filter((p) => p?.type === 'site');
  return {
    hashes: await Promise.all(parsed.map((p) => hashOf(key, p.key))),
    depth: parsed.reduce((d, p) => Math.max(d, p.depth), 0),
  };
}

/** Rewrite everything from the full plaintext list (unlocked only). */
async function saveAll(list) {
  const { pub, hkey } = await store.get(['pub', 'hkey']);
  const { hashes, depth } = await hashesFor(list, hkey);
  await store.set({ vault: [await seal(pub, list)], hashes: [...new Set(hashes)], depth });
  state.entries = list;
}

/** Append entries without the password (locked). */
async function appendLocked(lines) {
  const { pub, hkey, vault = [], hashes = [], depth = 0 } = await store.get(['pub', 'hkey', 'vault', 'hashes', 'depth']);
  const add = await hashesFor(lines, hkey);
  await store.set({
    vault: [...vault, await seal(pub, normalizeList(lines))],
    hashes: [...new Set([...hashes, ...add.hashes])],
    depth: Math.max(depth, add.depth),
  });
}

// ---------- rendering ----------

const isLocked = () => state.ready && !state.privateKey;

function show(view) {
  for (const id of ['setup', 'locked', 'unlocked']) $(id).hidden = id !== view;
  $('menuBtn').style.visibility = view === 'setup' ? 'hidden' : ''; // keeps its space
  for (const el of $('menu').querySelectorAll('[data-when]')) el.hidden = !el.dataset.when.split(' ').includes(view);
  if ($('menu').matches(':popover-open')) $('menu').hidePopover();
}

// ---------- menu ----------

const menu = $('menu');
const menuItems = () => [...menu.querySelectorAll('button:not([hidden])')];

menu.addEventListener('beforetoggle', (e) => {
  const open = e.newState === 'open';
  $('menuBtn').setAttribute('aria-expanded', open);
  if (!open) return;
  const r = $('menuBtn').getBoundingClientRect();
  menu.style.top = `${r.bottom + 8}px`; // --s-2
  menu.style.right = `${document.documentElement.clientWidth - r.right}px`;
});
menu.addEventListener('toggle', (e) => { if (e.newState === 'open') menuItems()[0]?.focus(); });
menu.addEventListener('click', (e) => { if (e.target.closest('button')) menu.hidePopover(); });
menu.addEventListener('keydown', (e) => {
  const items = menuItems();
  const i = items.indexOf(document.activeElement);
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (step) { e.preventDefault(); items[(i + step + items.length) % items.length].focus(); }
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); items.at(e.key === 'Home' ? 0 : -1).focus(); }
});

function render() {
  if (!state.ready) return show('setup'), $('setupPw').focus();
  if (isLocked()) {
    $('editor').value = '';
    problems = [];
    renderGutter();
    show('locked');
    return $('unlockPw').focus();
  }
  show('unlocked');
  $('editor').value = state.entries.join('\n');
  dirty = false;
  $('saveBtn').disabled = true;
  analyze();
}

// ---------- problems + line numbers ----------

let problems = [];       // [{ line, kind: 'err' | 'warn', text }], sorted by line
let shownProblem = null;

function analyze() {
  const lines = $('editor').value.split('\n');
  const list = [];
  lines.forEach((l, i) => {
    const p = parseEntry(l);
    if (p?.type === 'invalid') list.push({ line: i + 1, kind: 'err', text: p.error });
  });
  for (const r of redundancies(lines)) list.push({ ...r, kind: 'warn' });
  problems = list.sort((a, b) => a.line - b.line);
  renderGutter(lines.length);
  showProblem(problems.find((p) => p.kind === 'err') ?? problems[0] ?? null);
}

function showProblem(p) {
  shownProblem = p;
  const el = $('problem');
  el.disabled = !p;
  el.className = `problem ${p?.kind ?? ''}`;
  // Count first, so truncation only ever cuts the end of the message.
  const count = problems.length > 1 ? `${problems.indexOf(p) + 1}/${problems.length} · ` : '';
  el.textContent = p ? `${count}Line ${p.line}: ${p.text}` : 'No problems';
}

// Tooltip only when the message is cut off; otherwise it would just repeat what's visible.
$('problem').addEventListener('mouseenter', () => {
  const el = $('problem');
  el.title = shownProblem && el.scrollWidth > el.clientWidth ? `Line ${shownProblem.line}: ${shownProblem.text}` : '';
});

let gutterLines = 0;
function renderGutter(count = $('editor').value.split('\n').length) {
  const marks = new Map(problems.map((p) => [p.line, p]));
  const frag = document.createDocumentFragment();
  for (let i = 1; i <= count; i++) {
    const d = document.createElement('div');
    d.textContent = i;
    const m = marks.get(i);
    if (m) { d.className = m.kind; d.title = m.text; }
    frag.append(d);
  }
  $('gutter').replaceChildren(frag);
  $('gutter').scrollTop = $('editor').scrollTop;
  gutterLines = count;
}

$('editor').addEventListener('scroll', () => { $('gutter').scrollTop = $('editor').scrollTop; });

const lineAt = (text, index) => text.slice(0, index).split('\n').length;

function goToLine(n) {
  const ed = $('editor');
  const lines = ed.value.split('\n');
  let start = 0;
  for (let i = 0; i < n - 1; i++) start += lines[i].length + 1;
  ed.focus();
  ed.setSelectionRange(start, start + (lines[n - 1] ?? '').length);
  const lh = parseFloat(getComputedStyle(ed).lineHeight);
  ed.scrollTop = Math.max(0, (n - 1) * lh - ed.clientHeight / 2);
  ed.scrollLeft = 0;
}

$('problem').addEventListener('click', () => {
  if (!problems.length) return;
  const caret = lineAt($('editor').value, $('editor').selectionStart);
  const p = shownProblem && caret !== shownProblem.line
    ? shownProblem
    : problems.find((q) => q.line > caret) ?? problems[0];
  showProblem(p);
  goToLine(p.line);
});

// ---------- setup ----------

$('setupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if ($('setupPw').value !== $('setupConfirm').value) return say('Passwords do not match.', 'error');
  const { fields, privateKey } = await createVault($('setupPw').value);
  await store.set(fields);
  $('setupPw').value = $('setupConfirm').value = '';
  Object.assign(state, { ready: true, privateKey, entries: [] });
  touch(true);
  render();
  say('Password created. Add your sites below.');
});

// ---------- locked actions ----------

$('unlockForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('unlockBtn').disabled = true;
  try {
    const privateKey = await unlock($('unlockPw').value, await store.get(['kdf', 'priv']));
    if (!privateKey) {
      say('Wrong password.', 'error');
      return $('unlockPw').select();
    }
    $('unlockPw').value = '';
    await enter(privateKey);
    render();
  } finally {
    $('unlockBtn').disabled = false;
  }
});

/** Decrypt the list with the private key and switch to the unlocked state. */
async function enter(privateKey) {
  const { vault: boxes = [] } = await store.get('vault');
  const lists = await Promise.all(boxes.map((b) => open(privateKey, b)));
  Object.assign(state, { privateKey, entries: normalizeList(lists.flat()) });
  if (boxes.length > 1) await saveAll(state.entries); // fold entries added while locked into one box
  touch(true);
}

$('addBtn').addEventListener('click', async () => {
  const lines = $('addBox').value.split('\n');
  const bad = invalidLines(lines);
  if (bad.length) return reject('Nothing added.', bad);
  if (!normalizeList(lines).some((l) => parseEntry(l))) return say('Nothing to add.', 'error');
  await appendLocked(lines);
  $('addBox').value = '';
  say('Added.');
});

$('resetBtn').addEventListener('click', async () => {
  if (!confirm('This erases the whole list and the password. Continue?')) return;
  await store.clear();
  await forgetUnlock();
  Object.assign(state, { ready: false, privateKey: null, entries: [] });
  render();
  say('List and password erased.');
});

// ---------- editor ----------

let analyzeTimer;
$('editor').addEventListener('input', () => {
  dirty = $('editor').value !== state.entries.join('\n'); // undoing back to the saved list clears it
  $('saveBtn').disabled = !dirty;
  const count = $('editor').value.split('\n').length;
  if (count !== gutterLines) renderGutter(count); // numbers follow new lines at once
  clearTimeout(analyzeTimer);
  analyzeTimer = setTimeout(analyze, 150);
});

$('saveBtn').addEventListener('click', async () => {
  const lines = $('editor').value.split('\n');
  const bad = invalidLines(lines);
  if (bad.length) return reject('Not saved.', bad);
  const list = normalizeList(lines);
  const removed = countEntries(lines) - countEntries(list);
  await saveAll(list);
  render();
  say(removed ? `Saved. Removed ${removed} duplicate${removed === 1 ? '' : 's'}.` : 'Saved.');
});

$('sortBtn').addEventListener('click', () => {
  const ed = $('editor');
  const sorted = sortList(ed.value.split('\n')).join('\n');
  if (sorted === ed.value) return say('Already sorted.');
  ed.value = sorted;
  ed.dispatchEvent(new Event('input')); // marks unsaved and re-checks lines
  say('Sorted. Click Save to keep the new order.');
});

$('editor').addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); $('saveBtn').click(); }
});

// ---------- lock / 5-minute grace period ----------
//
// While unlocked, the private key is kept in chrome.storage.session so a reload
// doesn't ask for the password again. Every click or key press pushes the expiry
// 5 minutes out. When it passes, an alarm clears the key (even with no page open)
// and an open page locks itself, unless it has unsaved edits.

let idleTimer;
let lastTouch = 0;

async function forgetUnlock() {
  clearTimeout(idleTimer);
  await Promise.all([session.remove('unlock'), chrome.alarms.clear('relock')]);
}

function touch(force = false) {
  if (!state.privateKey) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => (dirty ? touch(true) : lock()), UNLOCK_TTL);
  const now = Date.now();
  if (!force && now - lastTouch < 30000) return; // refresh storage at most every 30 s
  lastTouch = now;
  const expires = now + UNLOCK_TTL;
  const key = state.privateKey;
  exportPrivate(key).then((pkcs8) => { if (state.privateKey === key) session.set({ unlock: { pkcs8, expires } }); }); // not if locked meanwhile
  chrome.alarms.create('relock', { when: expires });
}
for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => touch(), { passive: true, capture: true });

function lock() {
  forgetUnlock();
  Object.assign(state, { privateKey: null, entries: [] });
  $('pwDialog').close(); // never leave it open on a locked list
  render();
}
$('lockBtn').addEventListener('click', lock);

// Locking (or expiry) in another tab locks this one too, unless it has unsaved edits.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && 'unlock' in changes && !changes.unlock.newValue && state.privateKey && !dirty) lock();
});

window.addEventListener('beforeunload', (e) => { if (dirty && state.privateKey) e.preventDefault(); });

// ---------- import / export ----------

let importMode = 'merge';
function pickFile(mode) {
  importMode = mode;
  $('file').value = '';
  $('file').click();
}
$('importMerge').addEventListener('click', () => pickFile('merge'));
$('importReplace').addEventListener('click', () => pickFile('replace'));

$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  if (!file) return;
  let lines;
  try {
    const text = await file.text();
    const t = text.trim();
    if (t.startsWith('{') || t.startsWith('[')) {
      const data = JSON.parse(t);
      lines = Array.isArray(data) ? data : data.entries;
      if (!Array.isArray(lines) || lines.some((l) => typeof l !== 'string')) throw new Error('expected a list of strings');
    } else {
      lines = text.split(/\r?\n/);
    }
  } catch (e) {
    return say(`Import failed: ${e.message}`, 'error');
  }
  const bad = invalidLines(lines);
  if (bad.length) return reject('Import failed. Nothing changed.', bad);
  const imported = normalizeList(lines);
  const count = countEntries(imported);
  const plural = (n) => `${n} entr${n === 1 ? 'y' : 'ies'}`;

  if (isLocked()) {
    // Duplicates are folded away at the next unlock. Saying how many were
    // already listed here would reveal list contents without the password.
    await appendLocked(imported);
    return say(`Imported ${plural(count)}.`);
  }
  if (importMode === 'replace') {
    if (dirty && !confirm('Discard unsaved edits?')) return;
    if (!confirm('Replace the current list with the imported one?')) return;
    await saveAll(imported);
    render();
    return say(`Imported ${plural(count)}.`);
  }
  const base = normalizeList(dirty ? $('editor').value.split('\n') : state.entries);
  const merged = normalizeList([...base, ...imported]);
  if (invalidLines(merged).length) return say('Fix the invalid lines in the editor before merging.', 'error');
  await saveAll(merged);
  render();
  const added = countEntries(merged) - countEntries(base);
  say(`Added ${plural(added)}.${count > added ? ` ${count - added} already listed, skipped.` : ''}`);
});

$('exportBtn').addEventListener('click', () => {
  if (isLocked()) return;
  const data = JSON.stringify({ app: 'discreet-auto-incognito', version: 1, entries: state.entries }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  Object.assign(document.createElement('a'), {
    href: url,
    download: `discreet-auto-incognito-${new Date().toISOString().slice(0, 10)}.json`,
  }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  say('Exported. The file is not encrypted, so keep it somewhere safe.');
});

// ---------- password ----------

$('aboutBtn').addEventListener('click', () => {
  $('aboutVersion').textContent = `Version ${chrome.runtime.getManifest().version}`;
  $('aboutDialog').showModal();
});

const pwDialog = $('pwDialog');
$('pwBtn').addEventListener('click', () => { if (!isLocked()) pwDialog.showModal(); });
$('pwCancel').addEventListener('click', () => pwDialog.close());
pwDialog.addEventListener('close', () => { $('pwNew').value = $('pwConfirm').value = ''; });

$('pwForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isLocked()) return pwDialog.close();
  if ($('pwNew').value !== $('pwConfirm').value) return say('Passwords do not match.', 'error');
  await store.set(await changePassword(state.privateKey, $('pwNew').value));
  pwDialog.close();
  say('Password changed.');
});

// ---------- history purge ----------

$('purgeBtn').addEventListener('click', async () => {
  if (isLocked()) return;
  const m = compileKeys(state.entries);
  if (!m.keys.size) return say('The list is empty.', 'error');
  if (!confirm('Delete every history entry that matches the saved list? This includes visits from before a site was added.')) return;
  $('purgeBtn').disabled = true;
  try {
    const items = await chrome.history.search({ text: '', startTime: 0, maxResults: 1e6 });
    const hits = items.filter((i) => i.url && matchesKeys(m, i.url));
    await Promise.all(hits.map(({ url }) => chrome.history.deleteUrl({ url })));
    say(`Removed ${hits.length} history entr${hits.length === 1 ? 'y' : 'ies'}.`);
  } finally {
    $('purgeBtn').disabled = false;
  }
});

// ---------- boot ----------

const { kdf } = await store.get('kdf');
state.ready = !!kdf;
if (kdf) {
  const { unlock: saved } = await session.get('unlock');
  if (saved?.expires > Date.now()) {
    try { await enter(await importPrivate(saved.pkcs8)); } catch { await forgetUnlock(); }
  } else if (saved) {
    await forgetUnlock();
  }
}
render();
document.querySelector('main').style.visibility = '';
