const KEY = 'pope-christmas-v1';
const $ = (id) => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cellKey = (pid, gid) => pid + ':' + gid;

function defaults() {
  return {
    people: ['Sophie', 'Scott', 'Sophia', 'Jamie'].map((name) => ({ id: uid(), name })),
    givers: ['Me & Nina', 'Henry', 'Sam'].map((name) => ({ id: uid(), name })),
    gifts: {}
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '');
    if (s && Array.isArray(s.people) && Array.isArray(s.givers) && s.gifts) return s;
  } catch (e) {}
  return defaults();
}

let S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const LABELS = { red: 'Mangler', orange: 'Vet hva', green: 'Kjøpt', off: 'Ingen gave' };
const CYCLE = { red: 'orange', orange: 'green', green: 'red', off: 'red' };
function statusOf(gift) {
  if (gift.status === 'orange' || gift.status === 'green' || gift.status === 'red' || gift.status === 'off') return gift.status;
  if (gift.bought) return 'green';
  return 'red';
}
const giftOf = (pid, gid) => {
  const g = Object.assign({ status: 'red', text: '', tip: '', tipLink: '' }, S.gifts[cellKey(pid, gid)] || {});
  g.status = statusOf(g);
  return g;
};

let mode = null;
let edit = null;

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
      const search = !off && gift.text ? `<span class="search" data-prisjakt="${esc(gift.text)}" role="link" aria-label="Search price on Prisjakt">🔍</span>` : '';
      const noBtn = off ? '' : `<span class="nogift" data-no-gift="1" aria-label="Ingen gave">✖</span>`;
      h += `<button class="cell ${cls}" type="button" data-pid="${esc(p.id)}" data-gid="${esc(g.id)}" aria-label="${esc(p.name)} from ${esc(g.name)}: ${mark}${!off && gift.text ? ', ' + gift.text : ''}">
        <span class="dot">${mark}</span>
        <span class="txtwrap"><span class="txt">${text}</span>${tip}</span>
        ${noBtn}
        ${search}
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
  const who = $('sheetWho');
  const remove = $('remove');
  const nameLbl = $('nameLbl');
  const giftLbl = $('giftLbl');
  name.hidden = false;
  nameLbl.hidden = false;
  gift.hidden = true;
  giftLbl.hidden = true;
  who.hidden = true;
  remove.hidden = true;
  $('noGift').hidden = true;
  name.value = '';
  gift.value = '';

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
  } else if (mode === 'editGift') {
    const giftData = giftOf(edit.pid, edit.gid);
    const person = S.people.find((p) => p.id === edit.pid);
    const giver = S.givers.find((g) => g.id === edit.gid);
    $('sheetTitle').textContent = 'Gift';
    who.hidden = false;
    who.textContent = (person ? person.name : '') + '  ←  ' + (giver ? giver.name : '');
    name.hidden = true;
    nameLbl.hidden = true;
    gift.hidden = false;
    giftLbl.hidden = false;
    giftLbl.textContent = 'What to buy';
    gift.value = giftData.text || '';
    $('noGift').hidden = false;
    $('noGift').textContent = giftData.status === 'off' ? 'Give a gift' : '✖ Ingen gave';
  }
  $('sheet').hidden = false;
  setTimeout(() => (mode === 'editGift' ? gift : name).focus(), 50);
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
  } else if (mode === 'editGift') {
    const key = cellKey(edit.pid, edit.gid);
    const cur = giftOf(edit.pid, edit.gid);
    const text = $('gift').value.trim();
    let status = statusOf(cur);
    if (text && (status === 'red' || status === 'off')) status = 'orange';
    S.gifts[key] = { status, text, tip: cur.tip || '', tipLink: cur.tipLink || '' };
  }
  save();
  closeSheet();
  render();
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
  save();
  closeSheet();
  render();
}

function writeGift(pid, gid, fields) {
  const cur = giftOf(pid, gid);
  S.gifts[cellKey(pid, gid)] = {
    status: fields.status != null ? fields.status : cur.status,
    text: cur.text || '',
    tip: cur.tip || '',
    tipLink: cur.tipLink || '',
    ...fields
  };
  save();
  render();
}

function applyNoGift() {
  if (mode !== 'editGift' || !edit) return;
  const cur = giftOf(edit.pid, edit.gid);
  const next = statusOf(cur) === 'off' ? (cur.text ? 'orange' : 'red') : 'off';
  writeGift(edit.pid, edit.gid, { status: next });
  closeSheet();
}

document.addEventListener('click', (e) => {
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
    const key = cellKey(cell.dataset.pid, cell.dataset.gid);
    const cur = giftOf(cell.dataset.pid, cell.dataset.gid);
    const now = statusOf(cur);
    const next = now === 'off' ? (cur.text ? 'orange' : 'red') : CYCLE[now];
    S.gifts[key] = { status: next, text: cur.text || '', tip: cur.tip || '', tipLink: cur.tipLink || '' };
    save();
    render();
    if (navigator.vibrate) navigator.vibrate(20);
  }
});

$('form').addEventListener('submit', applySave);
$('cancel').addEventListener('click', closeSheet);
$('noGift').addEventListener('click', applyNoGift);
$('remove').addEventListener('click', applyDelete);
$('sheet').addEventListener('click', (e) => {
  if (e.target.id === 'sheet') closeSheet();
});

render();
