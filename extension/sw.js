import { candidates, importHashKey, hashOf } from './lib.js';

const EXT_ORIGIN = chrome.runtime.getURL('');
const NAV_FILTER = { url: [{ schemes: ['http', 'https'] }] };
const FRESH_TAB = /^(?:$|about:blank|chrome:\/\/newtab|chrome:\/\/new-tab-page|chrome-search:\/\/)/;

// ---- matcher: only salted hashes are ever read here, never the list itself ----

let state = null;   // { key, hashes: Set, depth }
let loading = null;
const cache = new Map(); // candidate -> hash (bounded)

async function load() {
  const { hkey, hashes = [], depth = 0 } = await chrome.storage.local.get(['hkey', 'hashes', 'depth']);
  return (state = { key: hkey ? await importHashKey(hkey) : null, hashes: new Set(hashes), depth });
}

async function hashed(key, text) {
  let h = cache.get(text);
  if (h === undefined) {
    h = await hashOf(key, text);
    if (cache.size > 1000) cache.clear();
    cache.set(text, h);
  }
  return h;
}

async function isListed(url) {
  const s = state ?? (await (loading ??= load().finally(() => (loading = null))));
  if (!s.key || !s.hashes.size) return false;
  for (const h of await Promise.all(candidates(url, s.depth).map((c) => hashed(s.key, c)))) {
    if (s.hashes.has(h)) return true;
  }
  return false;
}

chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local' || !('hashes' in c || 'hkey' in c || 'depth' in c)) return;
  if ('hkey' in c) cache.clear();
  state = null;
});

// ---- diverting ----

const recent = new Map();    // tabId -> { url, t } : dedupes incognito opens
const cancelled = new Map(); // tabId -> t : tabs we sent back to their previous page

function alreadyHandled(tabId, url) {
  const now = Date.now();
  const r = recent.get(tabId);
  if (r && r.url === url && now - r.t < 5000) return true;
  if (recent.size > 32) for (const [k, v] of recent) if (now - v.t > 5000) recent.delete(k);
  recent.set(tabId, { url, t: now });
  return false;
}

function openIncognito(url) {
  chrome.windows.create({ url, incognito: true, focused: true }).catch((e) => console.warn('Incognito open failed:', e));
}

function leaveTab(tabId) {
  chrome.tabs.goBack(tabId).catch(() => chrome.tabs.remove(tabId).catch(() => {}));
}

// 1) Earliest signal: a listed page is about to load.
chrome.webNavigation.onBeforeNavigate.addListener(async (d) => {
  if (d.frameId !== 0 || d.tabId < 0 || d.documentLifecycle === 'prerender') return;
  if (!(await isListed(d.url)) || alreadyHandled(d.tabId, d.url)) return;
  openIncognito(d.url);

  let tab;
  try { tab = await chrome.tabs.get(d.tabId); } catch { return; }
  const current = tab.url || ''; // last committed URL

  // New tab: close it before the page commits.
  if (FRESH_TAB.test(current)) return void chrome.tabs.remove(d.tabId).catch(() => {});
  // Listed page already showing (e.g. a reload): step back.
  if (current === d.url || (await isListed(current))) return void leaveTab(d.tabId);
  // Otherwise cancel the pending load by sending the tab to the page it is on.
  // Same-URL navigations replace the current entry, so the listed URL never commits.
  cancelled.set(d.tabId, Date.now());
  chrome.tabs.update(d.tabId, { url: current }).catch(() => cancelled.delete(d.tabId));
}, NAV_FILTER);

// 2) A listed page committed anyway (server redirect, or it won the race): leave it.
async function onFinished(d) {
  if (d.frameId !== 0 || d.tabId < 0 || d.documentLifecycle === 'prerender') return;
  if (d.error === 'net::ERR_ABORTED') return; // nothing committed
  if (!(await isListed(d.url))) return;
  if (!alreadyHandled(d.tabId, d.url)) openIncognito(d.url);
  const t = cancelled.get(d.tabId);
  cancelled.delete(d.tabId);
  if (t && Date.now() - t < 5000) return; // our navigation back is already under way
  leaveTab(d.tabId);
}
chrome.webNavigation.onCommitted.addListener(onFinished, NAV_FILTER);
chrome.webNavigation.onErrorOccurred.addListener(onFinished, NAV_FILTER);

// 3) Safety net: anything that still reaches history is removed,
//    as are this extension's own pages (no leftovers in history).
chrome.history.onVisited.addListener(async ({ url }) => {
  if (url.startsWith(EXT_ORIGIN) || (await isListed(url))) chrome.history.deleteUrl({ url });
});

// 4) "Recently closed": deleting an address from history also removes it from that list,
//    but only from entries that already exist. Ours were deleted while the tab was still
//    open, so when a tab or window closes, add the address back and delete it again.
const swept = new Map(); // url -> t : guards against repeating for the same entry

async function sweepClosed() {
  const urls = new Set();
  for (const s of await chrome.sessions.getRecentlyClosed()) {
    for (const t of s.tab ? [s.tab] : s.window?.tabs ?? []) if (t.url) urls.add(t.url);
  }
  const now = Date.now();
  for (const [u, t] of swept) if (now - t > 10000) swept.delete(u);
  for (const url of urls) {
    if (swept.has(url)) continue;
    if (!url.startsWith(EXT_ORIGIN) && !(/^https?:/.test(url) && (await isListed(url)))) continue;
    swept.set(url, now);
    await chrome.history.addUrl({ url });
    await chrome.history.deleteUrl({ url });
  }
}
chrome.sessions.onChanged.addListener(() => sweepClosed().catch(() => {}));
chrome.runtime.onStartup.addListener(() => sweepClosed().catch(() => {}));

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

// End of the settings page's 5-minute unlock grace period: forget the key.
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'relock') chrome.storage.session.remove('unlock'); });
