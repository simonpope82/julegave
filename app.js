const KEY = 'pope-christmas-v1';
const SESSION_KEY = 'pope-christmas-session';
const SYNCED_KEY = 'pope-christmas-synced';
const API = 'https://my-day-imog.onrender.com';
const SHARE_URL = 'https://simonpope82.github.io/julegave/';
const $ = (id) => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cellKey = (pid, gid) => pid + ':' + gid;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const LABELS = { red: 'Mangler', orange: 'Vet hva', green: 'Kjøpt', off: 'Ingen gave' };
const CYCLE = { red: 'orange', orange: 'green', green: 'red', off: 'red' };

function defaults() {
  return {
    people: ['Sophie', 'Scott', 'Sophia', 'Jamie'].map((name) => ({ id: uid(), name })),
    givers: ['Me & Nina', 'Henry', 'Sam'].map((name) => ({ id: uid(), name })),
    gifts: {},
    updatedAt: null
  };
}

function statusOf(gift) {
  if (gift.status === 'orange' || gift.status === 'green' || gift.status === 'red' || gift.status === 'off') return gift.status;
  if (gift.state === 'orange' || gift.state === 'green' || gift.state === 'red' || gift.state === 'off') return gift.state;
  if (gift.bought) return 'green';
  return 'red';
}

function cleanPrice(value) {
  if (value == null || value === '') return null;
  const n = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

function normalizeGift(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    status: statusOf(src),
    text: src.text || '',
    tip: src.tip || '',
    tipLink: src.tipLink || '',
    price: cleanPrice(src.price)
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return defaults();
  const people = Array.isArray(raw.people) ? raw.people : (Array.isArray(raw.rows) ? raw.rows : []);
  const givers = Array.isArray(raw.givers) ? raw.givers : (Array.isArray(raw.cols) ? raw.cols : []);
  const srcGifts = raw.gifts && typeof raw.gifts === 'object' ? raw.gifts : (raw.cells && typeof raw.cells === 'object' ? raw.cells : {});
  const gifts = {};
  Object.keys(srcGifts).forEach((key) => { gifts[key] = normalizeGift(srcGifts[key]); });
  if (!people.length && !givers.length) return defaults();
  return {
    people: people.map((p) => ({ id: String(p.id), name: String(p.name || '') })).filter((p) => p.id && p.name),
    givers: givers.map((g) => ({ id: String(g.id), name: String(g.name || '') })).filter((g) => g.id && g.name),
    gifts,
    updatedAt: raw.updatedAt || null
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '');
    if (s && (Array.isArray(s.people) || Array.isArray(s.rows))) return normalizeState(s);
  } catch (e) {}
  return defaults();
}

let S = load();
const giftOf = (pid, gid) => normalizeGift(S.gifts[cellKey(pid, gid)]);

function persist(fromServer) {
  if (!fromServer) S.updatedAt = new Date().toISOString();
  localStorage.setItem(KEY, JSON.stringify(S));
}

function hasLocalSheet(state) {
  if (!state) return false;
  if ((state.people && state.people.length) || (state.givers && state.givers.length)) return true;
  return Boolean(state.gifts && Object.keys(state.gifts).length);
}

function isEmptySheet(doc) {
  if (!doc) return true;
  const rows = doc.rows || doc.people || [];
  const cols = doc.cols || doc.givers || [];
  const cells = doc.cells || doc.gifts || {};
  return !rows.length && !cols.length && !Object.keys(cells).length;
}

function cellMeaningful(cell) {
  if (!cell || typeof cell !== 'object') return false;
  const state = cell.state || cell.status;
  if (state && state !== 'red') return true;
  if (String(cell.text || '').trim()) return true;
  return cell.price != null && cell.price !== '';
}

function hasMeaningfulCells(cells) {
  return Object.values(cells || {}).some(cellMeaningful);
}

function filledCount(cells) {
  return Object.values(cells || {}).filter(cellMeaningful).length;
}

function toApi(state) {
  const cells = {};
  Object.keys(state.gifts || {}).forEach((key) => {
    const g = normalizeGift(state.gifts[key]);
    cells[key] = { state: g.status, text: g.text || '', price: g.price, tip: g.tip || '', tipLink: g.tipLink || '' };
  });
  return {
    rows: (state.people || []).map((p) => ({ id: p.id, name: p.name })),
    cols: (state.givers || []).map((g) => ({ id: g.id, name: g.name })),
    cells,
    updatedAt: state.updatedAt || null
  };
}

function fromApi(doc) {
  const gifts = {};
  Object.keys(doc.cells || {}).forEach((key) => {
    gifts[key] = normalizeGift(doc.cells[key]);
  });
  return {
    people: (doc.rows || []).map((p) => ({ id: String(p.id), name: String(p.name || '') })).filter((p) => p.id && p.name),
    givers: (doc.cols || []).map((g) => ({ id: String(g.id), name: String(g.name || '') })).filter((g) => g.id && g.name),
    gifts,
    updatedAt: doc.updatedAt || null
  };
}

function formatKr(n) {
  const num = Number(n) || 0;
  const rounded = Math.round(num * 100) / 100;
  const parts = rounded.toFixed(rounded % 1 ? 2 : 0).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return parts.join(',') + ' kr';
}

function setSync(text) {
  const bar = $('syncBar');
  if (!text) {
    bar.hidden = true;
    bar.textContent = '';
    return;
  }
  bar.hidden = false;
  bar.textContent = text;
}

function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.style.display = 'block';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.style.display = 'none'; }, 2800);
}

function sessionToken() {
  return localStorage.getItem(SESSION_KEY) || '';
}

function setSession(token) {
  if (token) localStorage.setItem(SESSION_KEY, token);
  else localStorage.removeItem(SESSION_KEY);
}

let mode = null;
let edit = null;
let lockMode = 'unlock';
let pinBuf = '';
let pinFirst = '';
let changeOld = '';
let changeNew = '';
let unlocked = false;
let syncTimer = null;

function render() {
  const board = $('board');
  const n = S.givers.length;
  let h = `<div class="grid" style="--n:${n}">`;
  h += '<div class="corner"></div>';
  S.givers.forEach((g) => {
    h += `<button class="giver" type="button" data-edit-giver="${esc(g.id)}">${esc(g.name)}<span class="edit" aria-hidden="true">✏️</span></button>`;
  });
  h += '<button class="add-col" type="button" id="addGiver" aria-label="Add person who gives a gift">+</button>';
  S.people.forEach((p) => {
    h += `<button class="person" type="button" data-edit-person="${esc(p.id)}">${esc(p.name)}<span class="edit" aria-hidden="true">✏️</span></button>`;
    S.givers.forEach((g) => {
      const gift = giftOf(p.id, g.id);
      const cls = gift.status;
      const mark = LABELS[cls];
      const off = gift.status === 'off';
      const text = !off && gift.text ? esc(gift.text) : '';
      const tip = !off && gift.tip ? `<span class="tip">${esc(gift.tip)}</span>` : '';
      const price = !off && gift.price != null ? `<span class="price">${esc(formatKr(gift.price))}</span>` : '';
      const search = !off && gift.text ? `<span class="search" data-prisjakt="${esc(gift.text)}" role="link" aria-label="Search price on Prisjakt">🔍</span>` : '';
      const noBtn = off ? '' : `<span class="nogift" data-no-gift="1" aria-label="Ingen gave">✖</span>`;
      const krBtn = off ? '' : `<span class="krbtn" data-edit-price="1" aria-label="Price">kr</span>`;
      h += `<button class="cell ${cls}" type="button" data-pid="${esc(p.id)}" data-gid="${esc(g.id)}" aria-label="${esc(p.name)} from ${esc(g.name)}: ${mark}${!off && gift.text ? ', ' + gift.text : ''}">
        <span class="dot">${mark}</span>
        <span class="txtwrap"><span class="txt">${text}</span>${price}${tip}</span>
        ${noBtn}
        ${search}
        ${krBtn}
        <span class="pencil" data-edit-gift="1" aria-label="Write gift">✏️</span>
      </button>`;
    });
    h += '<div></div>';
  });
  h += '</div>';
  board.innerHTML = h;
}

function closeSheet() {
  $('sheet').hidden = true;
  mode = null;
  edit = null;
}

function openSheet(nextMode, nextEdit) {
  mode = nextMode;
  edit = nextEdit || null;
  const name = $('name');
  const gift = $('gift');
  const price = $('price');
  const who = $('sheetWho');
  const remove = $('remove');
  const nameLbl = $('nameLbl');
  const giftLbl = $('giftLbl');
  const priceLbl = $('priceLbl');
  name.hidden = false;
  nameLbl.hidden = false;
  gift.hidden = true;
  giftLbl.hidden = true;
  price.hidden = true;
  priceLbl.hidden = true;
  who.hidden = true;
  remove.hidden = true;
  $('noGift').hidden = true;
  name.value = '';
  gift.value = '';
  price.value = '';

  if (mode === 'addPerson') {
    $('sheetTitle').textContent = 'Add person';
    nameLbl.textContent = 'Name';
    name.placeholder = 'Name';
  } else if (mode === 'addGiver') {
    $('sheetTitle').textContent = 'Add who gives';
    nameLbl.textContent = 'Name';
    name.placeholder = 'Name';
  } else if (mode === 'editPerson') {
    $('sheetTitle').textContent = 'Edit person';
    nameLbl.textContent = 'Name';
    name.value = edit.name;
    remove.hidden = S.people.length <= 1;
    remove.textContent = 'Delete';
  } else if (mode === 'editGiver') {
    $('sheetTitle').textContent = 'Edit who gives';
    nameLbl.textContent = 'Name';
    name.value = edit.name;
    remove.hidden = S.givers.length <= 1;
    remove.textContent = 'Delete';
  } else if (mode === 'editGift' || mode === 'editPrice') {
    const giftData = giftOf(edit.pid, edit.gid);
    const person = S.people.find((p) => p.id === edit.pid);
    const giver = S.givers.find((g) => g.id === edit.gid);
    $('sheetTitle').textContent = mode === 'editPrice' ? 'Price' : 'Gift';
    who.hidden = false;
    who.textContent = (person ? person.name : '') + '  ←  ' + (giver ? giver.name : '');
    name.hidden = true;
    nameLbl.hidden = true;
    if (mode === 'editGift') {
      gift.hidden = false;
      giftLbl.hidden = false;
      giftLbl.textContent = 'What to buy';
      gift.value = giftData.text || '';
    }
    price.hidden = false;
    priceLbl.hidden = false;
    priceLbl.textContent = 'Price, kr';
    price.value = giftData.price != null ? String(giftData.price) : '';
    $('noGift').hidden = false;
    $('noGift').textContent = giftData.status === 'off' ? 'Give a gift' : '✖ Ingen gave';
  }
  $('sheet').hidden = false;
  setTimeout(() => {
    if (mode === 'editPrice') price.focus();
    else if (mode === 'editGift') gift.focus();
    else name.focus();
  }, 50);
}

function writeGift(pid, gid, fields) {
  const cur = giftOf(pid, gid);
  S.gifts[cellKey(pid, gid)] = {
    status: fields.status != null ? fields.status : cur.status,
    text: fields.text != null ? fields.text : (cur.text || ''),
    tip: fields.tip != null ? fields.tip : (cur.tip || ''),
    tipLink: fields.tipLink != null ? fields.tipLink : (cur.tipLink || ''),
    price: fields.price !== undefined ? fields.price : cur.price
  };
  persist();
  render();
  queueSync();
}

function applySave(e) {
  e.preventDefault();
  if (mode === 'addPerson') {
    const name = $('name').value.trim();
    if (!name) return;
    S.people.push({ id: uid(), name });
  } else if (mode === 'addGiver') {
    const name = $('name').value.trim();
    if (!name) return;
    S.givers.push({ id: uid(), name });
  } else if (mode === 'editPerson') {
    const name = $('name').value.trim();
    if (!name) return;
    const p = S.people.find((x) => x.id === edit.id);
    if (p) p.name = name;
  } else if (mode === 'editGiver') {
    const name = $('name').value.trim();
    if (!name) return;
    const g = S.givers.find((x) => x.id === edit.id);
    if (g) g.name = name;
  } else if (mode === 'editGift' || mode === 'editPrice') {
    const cur = giftOf(edit.pid, edit.gid);
    const text = mode === 'editGift' ? $('gift').value.trim() : (cur.text || '');
    const price = cleanPrice($('price').value);
    let status = statusOf(cur);
    if (text && (status === 'red' || status === 'off')) status = 'orange';
    writeGift(edit.pid, edit.gid, { status, text, price });
    closeSheet();
    return;
  }
  persist();
  closeSheet();
  render();
  queueSync();
}

function applyDelete() {
  if (mode === 'editPerson' && S.people.length > 1) {
    S.people = S.people.filter((p) => p.id !== edit.id);
    Object.keys(S.gifts).forEach((k) => {
      if (k.startsWith(edit.id + ':')) delete S.gifts[k];
    });
  } else if (mode === 'editGiver' && S.givers.length > 1) {
    S.givers = S.givers.filter((g) => g.id !== edit.id);
    Object.keys(S.gifts).forEach((k) => {
      if (k.endsWith(':' + edit.id)) delete S.gifts[k];
    });
  } else {
    return;
  }
  persist();
  closeSheet();
  render();
  queueSync();
}

function applyNoGift() {
  if ((mode !== 'editGift' && mode !== 'editPrice') || !edit) return;
  const cur = giftOf(edit.pid, edit.gid);
  const next = statusOf(cur) === 'off' ? (cur.text ? 'orange' : 'red') : 'off';
  writeGift(edit.pid, edit.gid, { status: next });
  closeSheet();
}

function totals() {
  const perPerson = S.people.map((p) => {
    let sum = 0;
    S.givers.forEach((g) => {
      const gift = giftOf(p.id, g.id);
      if (gift.status !== 'off' && gift.price != null) sum += gift.price;
    });
    return { name: p.name, sum };
  });
  const perGiver = S.givers.map((g) => {
    let sum = 0;
    S.people.forEach((p) => {
      const gift = giftOf(p.id, g.id);
      if (gift.status !== 'off' && gift.price != null) sum += gift.price;
    });
    return { name: g.name, sum };
  });
  const grand = perPerson.reduce((n, row) => n + row.sum, 0);
  return { perPerson, perGiver, grand };
}

function showSummary() {
  const { perPerson, perGiver, grand } = totals();
  let h = '<div class="who">Per person</div>';
  perPerson.forEach((row) => {
    h += `<div class="sum-row"><span>${esc(row.name)}</span><b>${esc(formatKr(row.sum))}</b></div>`;
  });
  h += '<div class="who" style="margin-top:16px">From</div>';
  perGiver.forEach((row) => {
    h += `<div class="sum-row"><span>${esc(row.name)}</span><b>${esc(formatKr(row.sum))}</b></div>`;
  });
  h += `<div class="sum-total"><span>Total</span><b>${esc(formatKr(grand))}</b></div>`;
  $('sumBody').innerHTML = h;
  $('sumSheet').hidden = false;
}

async function shareApp() {
  const data = { title: 'Pope Christmas', url: SHARE_URL, text: 'Pope Christmas' };
  try {
    if (navigator.share) {
      await navigator.share(data);
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(SHARE_URL);
    toast('Link copied');
  } catch (e) {
    toast(SHARE_URL);
  }
}

function renderPad() {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  $('pad').innerHTML = keys.map((key) => {
    if (key === '') return '<div></div>';
    if (key === 'del') return '<button type="button" data-pad="del" aria-label="Delete">←</button>';
    return `<button type="button" data-pad="${key}">${key}</button>`;
  }).join('');
}

function renderDots() {
  const n = 4;
  $('lockDots').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < pinBuf.length ? 'on' : ''}"></i>`).join('');
}

function showLock(next, sub, err) {
  lockMode = next;
  pinBuf = '';
  $('lockSub').textContent = sub;
  $('lockErr').textContent = err || '';
  renderDots();
  $('lock').hidden = false;
}

function hideLock() {
  $('lock').hidden = true;
  pinBuf = '';
  pinFirst = '';
  unlocked = true;
}

function queueSync() {
  if (!unlocked) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { syncNow('push').catch(() => {}); }, 800);
}

async function apiFetch(path, opts) {
  let lastErr = null;
  for (let i = 0; i < 8; i++) {
    try {
      const headers = Object.assign({ 'Content-Type': 'application/json' }, (opts && opts.headers) || {});
      const token = sessionToken();
      if (token && !headers.Authorization) headers.Authorization = 'Bearer ' + token;
      const res = await fetch(API + path, Object.assign({}, opts, { headers, cache: 'no-store', signal: AbortSignal.timeout(90000) }));
      if (res.status === 429 || res.status >= 500) {
        setSync('Syncing...');
        await sleep(4000 + i * 1000);
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      setSync('Syncing...');
      await sleep(4000 + i * 1000);
    }
  }
  setSync('Waiting for server');
  throw lastErr || new Error('Waiting for server');
}

async function readJsonSafe(res) {
  try { return await res.json(); } catch (e) { return {}; }
}

async function syncNow(reason) {
  if (!sessionToken()) return;
  setSync('Syncing...');
  const res = await apiFetch('/api/julegave', { method: 'GET' });
  if (res.status === 401) {
    setSession('');
    setSync('');
    unlocked = false;
    pinFirst = '';
    showLock('unlock', 'Enter PIN', 'Enter your PIN again');
    return;
  }
  if (!res.ok) throw new Error('Could not sync');
  const remote = await readJsonSafe(res);
  const synced = localStorage.getItem(SYNCED_KEY) === '1';
  const remoteEmpty = isEmptySheet(remote);
  const remoteMeaningful = hasMeaningfulCells(remote.cells);
  const localData = hasLocalSheet(S);
  const localMeaningful = hasMeaningfulCells(S.gifts);
  const localNewer = Boolean(S.updatedAt && remote.updatedAt && S.updatedAt > remote.updatedAt);

  if ((remoteEmpty || !remoteMeaningful) && (localMeaningful || (localData && remoteEmpty))) {
    // Keep Tay's existing local list. Never replace it with an empty server sheet.
    await pushLocal();
  } else if (!synced && localMeaningful && filledCount(S.gifts) >= filledCount(remote.cells)) {
    await pushLocal();
  } else if (synced && localNewer && localData) {
    await pushLocal();
  } else if (!remoteEmpty) {
    S = fromApi(remote);
    persist(true);
    render();
    localStorage.setItem(SYNCED_KEY, '1');
  } else if (localData) {
    await pushLocal();
  }
  setSync('');
}

async function pushLocal() {
  const res = await apiFetch('/api/julegave', { method: 'PUT', body: JSON.stringify(toApi(S)) });
  if (res.status === 401) {
    setSession('');
    unlocked = false;
    showLock('unlock', 'Enter PIN', 'Enter your PIN again');
    return;
  }
  if (!res.ok) throw new Error('Could not save');
  const saved = await readJsonSafe(res);
  if (saved && saved.updatedAt) {
    S.updatedAt = saved.updatedAt;
    persist(true);
  }
  localStorage.setItem(SYNCED_KEY, '1');
}

async function afterPin(token, wasSet) {
  setSession(token);
  hideLock();
  render();
  try {
    await syncNow(wasSet ? 'first' : 'unlock');
  } catch (err) {
    setSync('Waiting for server');
  }
}

async function submitPin() {
  const pin = pinBuf;
  if (pin.length < 4) return;
  $('lockErr').textContent = '';
  if (lockMode === 'set') {
    pinFirst = pin;
    showLock('confirm', 'Enter the same PIN again');
    return;
  }
  if (lockMode === 'confirm') {
    if (pin !== pinFirst) {
      pinFirst = '';
      showLock('set', 'Choose a PIN', 'Not the same. Try again.');
      return;
    }
    setSync('Syncing...');
    try {
      const res = await apiFetch('/api/julegave/pin', { method: 'POST', body: JSON.stringify({ pin }) });
      const body = await readJsonSafe(res);
      if (!res.ok) {
        showLock('set', 'Choose a PIN', body.error || 'Could not save PIN');
        return;
      }
      await afterPin(body.token, true);
    } catch (err) {
      showLock('confirm', 'Enter the same PIN again', 'Waiting for server. Try again.');
      pinBuf = pinFirst ? pinFirst : '';
      // after mismatch path we already moved; keep confirm and let them retry
      pinBuf = '';
      renderDots();
    }
    return;
  }
  if (lockMode === 'unlock') {
    setSync('Syncing...');
    try {
      const res = await apiFetch('/api/julegave/pin', { method: 'POST', body: JSON.stringify({ pin }) });
      const body = await readJsonSafe(res);
      if (res.status === 401) {
        showLock('unlock', 'Enter PIN', 'Wrong code');
        return;
      }
      if (!res.ok) {
        showLock('unlock', 'Enter PIN', body.error || 'Could not open');
        return;
      }
      await afterPin(body.token, body.set);
    } catch (err) {
      showLock('unlock', 'Enter PIN', 'Waiting for server. Try again.');
    }
    return;
  }
  if (lockMode === 'changeOld') {
    changeOld = pin;
    changeNew = '';
    showLock('changeNew', 'New PIN');
    return;
  }
  if (lockMode === 'changeNew') {
    if (pin === changeOld) {
      showLock('changeNew', 'New PIN', 'Use a new PIN');
      return;
    }
    changeNew = pin;
    showLock('changeConfirm', 'Enter the new PIN again');
    return;
  }
  if (lockMode === 'changeConfirm') {
    if (pin !== changeNew) {
      showLock('changeNew', 'New PIN', 'Not the same. Try again.');
      return;
    }
    setSync('Syncing...');
    try {
      const res = await apiFetch('/api/julegave/pin', { method: 'PUT', body: JSON.stringify({ oldPin: changeOld, newPin: pin }) });
      const body = await readJsonSafe(res);
      if (res.status === 401) {
        showLock('changeOld', 'Old PIN', 'Wrong code');
        return;
      }
      if (!res.ok) {
        showLock('changeOld', 'Old PIN', body.error || 'Could not change PIN');
        return;
      }
      setSession(body.token);
      changeOld = '';
      changeNew = '';
      hideLock();
      setSync('');
      toast('PIN changed');
    } catch (err) {
      showLock('changeConfirm', 'Enter the new PIN again', 'Waiting for server. Try again.');
    }
  }
}

function addPad(key) {
  if (key === 'del') {
    pinBuf = pinBuf.slice(0, -1);
    renderDots();
    return;
  }
  if (!/^\d$/.test(key) || pinBuf.length >= 8) return;
  pinBuf += key;
  renderDots();
  if (pinBuf.length >= 4) submitPin();
}

async function boot() {
  render();
  renderPad();
  renderDots();
  const existing = sessionToken();
  if (existing) {
    hideLock();
    try {
      await syncNow('boot');
    } catch (err) {
      setSync('Waiting for server');
    }
    return;
  }
  showLock('unlock', 'Opening...', '');
  setSync('Syncing...');
  try {
    const res = await apiFetch('/api/julegave/status', { method: 'GET' });
    const body = await readJsonSafe(res);
    setSync('');
    if (body && body.pinSet) showLock('unlock', 'Enter PIN');
    else showLock('set', 'Choose a PIN');
  } catch (err) {
    showLock('unlock', 'Enter PIN', 'Waiting for server. Try again.');
  }
}

document.addEventListener('click', (e) => {
  const pad = e.target.closest('[data-pad]');
  if (pad) return addPad(pad.dataset.pad);
  if (!unlocked && !$('lock').hidden) return;

  const addGiver = e.target.closest('#addGiver');
  if (addGiver) return openSheet('addGiver');
  const addPerson = e.target.closest('#addPerson');
  if (addPerson) return openSheet('addPerson');
  const noGift = e.target.closest('[data-no-gift]');
  if (noGift) {
    e.preventDefault();
    e.stopPropagation();
    const cell = noGift.closest('.cell');
    writeGift(cell.dataset.pid, cell.dataset.gid, { status: 'off' });
    if (navigator.vibrate) navigator.vibrate(20);
    return;
  }
  const search = e.target.closest('[data-prisjakt]');
  if (search) {
    e.preventDefault();
    e.stopPropagation();
    const q = encodeURIComponent(search.dataset.prisjakt);
    window.open('https://www.prisjakt.no/search?search=' + q, '_blank', 'noopener');
    return;
  }
  const priceBtn = e.target.closest('[data-edit-price]');
  if (priceBtn) {
    e.preventDefault();
    e.stopPropagation();
    const cell = priceBtn.closest('.cell');
    return openSheet('editPrice', { pid: cell.dataset.pid, gid: cell.dataset.gid });
  }
  const editGift = e.target.closest('[data-edit-gift]');
  if (editGift) {
    e.preventDefault();
    e.stopPropagation();
    const cell = editGift.closest('.cell');
    return openSheet('editGift', { pid: cell.dataset.pid, gid: cell.dataset.gid });
  }
  const editPerson = e.target.closest('[data-edit-person]');
  if (editPerson) {
    const p = S.people.find((x) => x.id === editPerson.dataset.editPerson);
    if (p) openSheet('editPerson', p);
    return;
  }
  const editGiver = e.target.closest('[data-edit-giver]');
  if (editGiver) {
    const g = S.givers.find((x) => x.id === editGiver.dataset.editGiver);
    if (g) openSheet('editGiver', g);
    return;
  }
  const cell = e.target.closest('.cell');
  if (cell) {
    const cur = giftOf(cell.dataset.pid, cell.dataset.gid);
    const now = statusOf(cur);
    const next = now === 'off' ? (cur.text ? 'orange' : 'red') : CYCLE[now];
    writeGift(cell.dataset.pid, cell.dataset.gid, { status: next });
    if (navigator.vibrate) navigator.vibrate(20);
  }
});

$('form').addEventListener('submit', applySave);
$('cancel').addEventListener('click', closeSheet);
$('noGift').addEventListener('click', applyNoGift);
$('remove').addEventListener('click', applyDelete);
$('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
$('sumClose').addEventListener('click', () => { $('sumSheet').hidden = true; });
$('sumSheet').addEventListener('click', (e) => { if (e.target.id === 'sumSheet') $('sumSheet').hidden = true; });
$('sumBtn').addEventListener('click', showSummary);
$('shareBtn').addEventListener('click', shareApp);
$('gearBtn').addEventListener('click', () => {
  if (!unlocked) return;
  changeOld = '';
  changeNew = '';
  showLock('changeOld', 'Old PIN');
});

document.addEventListener('keydown', (e) => {
  if ($('lock').hidden) return;
  if (e.key === 'Backspace') {
    e.preventDefault();
    addPad('del');
  } else if (/^\d$/.test(e.key)) {
    addPad(e.key);
  }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });

boot();
