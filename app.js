const STORAGE_KEY = 'quit_streak_items_v1';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

let state = {
  items: loadItems(),
  currentId: null,
  sort: 'longest',
  query: ''
};

function loadItems() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
}

function todayStr() { return new Date().toISOString().slice(0,10); }
function toDateMid(s) { const d = new Date(s+'T00:00:00'); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function daysSince(s) {
  const start = toDateMid(s);
  const now = toDateMid(new Date());
  return Math.max(0, Math.floor((+now - +start) / 86400000));
}
function formatTH(s) {
  const d = new Date(s + 'T00:00:00');
  return new Intl.DateTimeFormat('th-TH', { dateStyle: 'long' }).format(d);
}
function nextMilestone(days) {
  const ms = [1,3,7,14,21,30,60,90,120,180,365,500,730,1000];
  for (const m of ms) if (days < m) return m;
  return null;
}
function bestStreakFor(item) {
  return item.best || daysSince(item.quitDate);
}

function render() {
  renderSummary();
  renderDetail();
}

function renderSummary() {
  $('#tabSummary').classList.add('active');
  $('#tabDetail').classList.remove('active');
  $('#viewSummary').classList.add('active');
  $('#viewDetail').classList.remove('active');

  const q = state.query.trim().toLowerCase();
  let list = state.items.filter(it =>
    !q || it.title.toLowerCase().includes(q) || (it.description||'').toLowerCase().includes(q)
  );

  list.sort((a,b) => {
    const da = daysSince(a.quitDate);
    const db = daysSince(b.quitDate);
    if (state.sort==='longest') return db-da;
    if (state.sort==='shortest') return da-db;
    if (state.sort==='newest') return b.createdAt - a.createdAt;
    if (state.sort==='oldest') return a.createdAt - b.createdAt;
    return 0;
  });

  const $list = $('#list');
  $list.innerHTML = '';
  $('#empty').style.display = list.length ? 'none' : 'block';

  list.forEach(it => {
    const d = daysSince(it.quitDate);
    const m = nextMilestone(d);
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card__row">
        <div>
          <div class="title">${escapeHTML(it.title)}</div>
          <div class="meta">เริ่มเลิก: ${formatTH(it.quitDate)}</div>
          <div class="meta">${m ? `เป้าหมายถัดไป: ${m} วัน (อีก ${m-d} วัน)` : 'คุณทะลุทุกหมุดแล้ว 👏'}</div>
        </div>
        <div class="streak">${d} วัน</div>
      </div>
      <div class="card__row" style="margin-top:8px">
        <button class="btn-ghost" data-act="open" data-id="${it.id}">ดูรายละเอียด</button>
        <button class="btn-ghost" data-act="reset" data-id="${it.id}">เริ่มนับใหม่ (วันนี้)</button>
        <button class="btn-ghost" data-act="edit" data-id="${it.id}">แก้ไข</button>
        <button class="btn-ghost" data-act="del" data-id="${it.id}">ลบ</button>
      </div>
    `;
    $list.appendChild(card);
  });

  $list.querySelectorAll('button').forEach(btn=>{
    const id = btn.dataset.id;
    const act = btn.dataset.act;
    btn.addEventListener('click', ()=>{
      if (act==='open') openDetail(id);
      if (act==='reset') resetToday(id);
      if (act==='edit') openSheet(id);
      if (act==='del') delItem(id);
    });
  });
}

function renderDetail() {
  if (!state.currentId) return;
  const it = state.items.find(x=>x.id===state.currentId);
  if (!it) return;

  $('#tabSummary').classList.remove('active');
  $('#tabDetail').classList.add('active');
  $('#viewSummary').classList.remove('active');
  $('#viewDetail').classList.add('active');

  const d = daysSince(it.quitDate);
  const m = nextMilestone(d);

  $('#detailTitle').textContent = it.title;
  $('#detailStreak').textContent = `${d} วัน`;
  $('#detailMeta').textContent = `เริ่มเลิก: ${formatTH(it.quitDate)}`;
  $('#detailMilestone').textContent = m ? `เป้าหมายถัดไป: ${m} วัน (อีก ${m-d} วัน)` : 'คุณทะลุทุกหมุดแล้ว 👏';
  $('#detailDesc').value = it.description || '';

  $('#statCurrent').textContent = `${d} วัน`;
  $('#statBest').textContent = `${bestStreakFor(it)} วัน`;
  $('#statResets').textContent = `${(it.resets||[]).length} ครั้ง`;
}

function openDetail(id){
  state.currentId = id;
  renderDetail();
}

function resetToday(id){
  const it = state.items.find(x=>x.id===id);
  if (!it) return;
  const d = daysSince(it.quitDate);
  it.best = Math.max(it.best||0, d);
  it.resets = (it.resets||[]).concat([todayStr()]);
  it.quitDate = todayStr();
  it.updatedAt = Date.now();
  saveItems();
  render();
}

function delItem(id){
  state.items = state.items.filter(x=>x.id!==id);
  if (state.currentId===id) state.currentId = null;
  saveItems();
  render();
}

function openSheet(id=null){
  const sheet = $('#sheet');
  sheet.classList.add('open');
  const isEdit = !!id;
  $('#sheetTitle').textContent = isEdit ? 'แก้ไขรายการ' : 'เพิ่มรายการ';
  const $title = $('#fTitle'), $date = $('#fDate'), $desc = $('#fDesc');

  if (isEdit) {
    const it = state.items.find(x=>x.id===id);
    $title.value = it.title;
    $date.value = it.quitDate;
    $desc.value = it.description || '';
    $('#btnSubmit').onclick = ()=>{
      if (!$title.value.trim() || !$date.value) return;
      it.title = $title.value.trim();
      it.quitDate = $date.value;
      it.description = $desc.value.trim() || undefined;
      it.updatedAt = Date.now();
      saveItems(); sheet.classList.remove('open'); render();
    };
  } else {
    $title.value = '';
    $date.value = todayStr();
    $desc.value = '';
    $('#btnSubmit').onclick = ()=>{
      if (!$title.value.trim() || !$date.value) return;
      const now = Date.now();
      const newItem = {
        id: crypto.randomUUID(),
        title: $title.value.trim(),
        description: $desc.value.trim() || undefined,
        quitDate: $date.value,
        createdAt: now,
        updatedAt: now,
        resets: [],
        best: 0
      };
      state.items.unshift(newItem);
      saveItems(); sheet.classList.remove('open'); render();
    };
  }
  $('#btnCancel').onclick = ()=> sheet.classList.remove('open');
}

function escapeHTML(s){ return s.replace(/[&<>"']/g, m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',\"'\":'&#39;'}[m])); }

$('#btnAdd').addEventListener('click', ()=> openSheet(null));
$('#tabSummary').addEventListener('click', ()=> { state.currentId=null; renderSummary(); });
$('#tabDetail').addEventListener('click', ()=> { if (state.currentId) renderDetail(); });
$('#q').addEventListener('input', e=> { state.query = e.target.value; renderSummary(); });
$('#sort').addEventListener('change', e=> { state.sort = e.target.value; renderSummary(); });

$('#btnResetToday').addEventListener('click', ()=> { if (!state.currentId) return; resetToday(state.currentId); renderDetail(); });
$('#btnSaveDetail').addEventListener('click', ()=>{
  if (!state.currentId) return;
  const it = state.items.find(x=>x.id===state.currentId);
  if (!it) return;
  it.description = $('#detailDesc').value.trim() || undefined;
  it.updatedAt = Date.now();
  saveItems(); renderDetail();
});
$('#btnDelete').addEventListener('click', ()=> { if (!state.currentId) return; delItem(state.currentId); state.currentId=null; renderSummary(); });

function tickMinute(){ render(); }
setInterval(tickMinute, 60000);
render();
