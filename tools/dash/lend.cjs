/* Receivables menu (Авлага) + interest/monthly-payment terms for debts + receipt folders.
   Data: localStorage mm-lend; receipt files: IndexedDB mm-files (kept out of sight until a folder is opened). */
(function () {
  function pad(n) { return String(n).padStart(2, '0'); }
  function addMonths(iso, k, day) {
    var p = iso.split('-').map(Number), y = p[0], m = p[1] - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return y + '-' + pad(m + 1) + '-' + pad(Math.min(day || p[2], last));
  }
  // Simple monthly interest: interest/month = principal × rate%; total = principal + interest × months;
  // monthly payment = total ÷ months; payments fall on `payday` each month starting the month after `date`.
  function plan(t, paid, today) {
    var amount = Math.max(0, Number(t.amount) || 0), rate = Math.max(0, Number(t.rate) || 0), months = Math.max(1, Math.round(Number(t.months) || 1));
    var day = Math.min(31, Math.max(1, Math.round(Number(t.payday) || Number(String(t.date || '').slice(8, 10)) || 1)));
    var interest = Math.round(amount * rate / 100), total = amount + interest * months, monthly = Math.ceil(total / months);
    var remaining = Math.max(0, total - (Number(paid) || 0)), next = null;
    if (remaining > 0 && t.date) for (var k = 1; k <= months; k++) { var d = addMonths(t.date, k, day); if (!today || d >= today) { next = d; break; } if (k === months) next = d; }
    return { interest: interest, totalInterest: interest * months, total: total, monthly: monthly, remaining: remaining, next: next, end: t.date ? addMonths(t.date, months, day) : null };
  }
  // Allocate received payments to the oldest instalments, retaining unpaid due dates.
  function calendarReceivables(recv) {
    var dates = {};
    (Array.isArray(recv) ? recv : []).forEach(function (r) {
      if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) return;
      var paid = (r.payments || []).reduce(function (a, p) { return a + Math.max(0, Number(p.amount) || 0); }, 0);
      var p = plan(r, paid), months = Math.min(600, Math.max(1, Math.round(Number(r.months) || 1)));
      var day = Math.min(31, Math.max(1, Math.round(Number(r.payday) || Number(r.date.slice(8)) || 1)));
      if (!p.remaining) return;
      for (var k = 1; k <= months; k++) {
        var instalment = Math.min(p.monthly, Math.max(0, p.total - p.monthly * (k - 1)));
        var due = Math.max(0, instalment - paid); paid = Math.max(0, paid - instalment);
        if (!due) continue;
        var date = addMonths(r.date, k, day);
        if (!dates[date]) dates[date] = { amount: 0, names: [] };
        dates[date].amount += due; dates[date].names.push(String(r.name || 'Авлага'));
      }
    });
    return dates;
  }
  var api = { plan: plan, addMonths: addMonths, calendarReceivables: calendarReceivables };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.__mmLend = api;

  var D = document, KEY = 'mm-lend', mode = false, pending = false, editing = null;
  function load() { try { var v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { recv: v.recv || [], terms: v.terms || {} }; } catch (e) { return { recv: [], terms: {} }; } }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new Event('mm-lend-change')); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return Math.round(n || 0).toLocaleString('en-US') + ' ₮'; }
  function today() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function uid() { return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2); }
  function paidOf(r) { return (r.payments || []).reduce(function (a, p) { return a + p.amount; }, 0); }
  function debts() { try { var sd = JSON.parse(D.getElementById('offline-data').textContent), raw = localStorage.getItem('minii-mungu-offline-v1:' + sd.instance); return ((raw ? JSON.parse(raw).records : sd.records) || []).filter(function (r) { return r.type === 'debt'; }); } catch (e) { return []; } }

  /* ---- receipt files in IndexedDB ---- */
  var dbp = null;
  function db() { return dbp || (dbp = new Promise(function (ok, no) { var q = indexedDB.open('mm-files', 1); q.onupgradeneeded = function () { q.result.createObjectStore('files', { keyPath: 'id' }).createIndex('owner', 'owner'); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; })); }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('files', mode), r = fn(t.objectStore('files')); t.oncomplete = function () { ok(r && r.result); }; t.onerror = function () { no(t.error); }; }); }); }
  function listFiles(owner) { return tx('readonly', function (s) { return s.index('owner').getAll(owner); }); }
  var counts = {};
  function refreshCount(owner) { return listFiles(owner).then(function (f) { counts[owner] = f.length; D.querySelectorAll('[data-fold="' + owner + '"] em').forEach(function (e) { e.textContent = f.length; }); }); }
  function shrink(file) {
    if (!/^image\//.test(file.type)) return Promise.resolve(file);
    return new Promise(function (ok) { var img = new Image(), u = URL.createObjectURL(file); img.onload = function () { var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = D.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { ok(b || file); }, 'image/jpeg', .82); }; img.onerror = function () { URL.revokeObjectURL(u); ok(file); }; img.src = u; });
  }
  function addFiles(owner, files) {
    return Promise.all([].slice.call(files).filter(function (f) { return f.size <= 15e6 && /^(image\/|application\/pdf)/.test(f.type); }).map(function (f) {
      return shrink(f).then(function (b) { return tx('readwrite', function (s) { s.put({ id: uid(), owner: owner, name: f.name.slice(0, 120), type: b.type || f.type, data: b, at: Date.now() }); }); });
    })).then(function () { return refreshCount(owner); });
  }
  function folder(owner, title) {
    var m = D.createElement('div'); m.className = 'mmFold'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Баримтын хавтас');
    m.innerHTML = '<div class="box"><div class="top"><b>📁 ' + esc(title) + ' — баримтууд</b><button type="button" data-x aria-label="Хаах">×</button></div><div class="files"></div><label class="add">+ Баримт хавсаргах<input type="file" accept="image/*,application/pdf" multiple hidden></label></div>';
    D.body.appendChild(m); var urls = [];
    function draw() {
      urls.forEach(URL.revokeObjectURL); urls = [];
      listFiles(owner).then(function (fs) {
        var el = m.querySelector('.files'); if (!fs.length) { el.innerHTML = '<p class="empty">Хавсаргасан баримт алга.</p>'; return; }
        el.innerHTML = fs.map(function (f) { var u = URL.createObjectURL(f.data); urls.push(u); return '<div class="f"><a href="' + u + '" target="_blank" rel="noopener">' + (/^image\//.test(f.type) ? '<img src="' + u + '" alt="' + esc(f.name) + '">' : '<span class="pdf">PDF</span>') + '</a><small>' + esc(f.name) + '</small><button type="button" data-del="' + f.id + '">Устгах</button></div>'; }).join('');
      });
    }
    m.addEventListener('click', function (e) {
      if (e.target === m || e.target.closest('[data-x]')) { urls.forEach(URL.revokeObjectURL); m.remove(); }
      var d = e.target.closest('[data-del]'); if (d && confirm('Энэ баримтыг устгах уу?')) tx('readwrite', function (s) { s.delete(d.dataset.del); }).then(function () { refreshCount(owner); draw(); });
    });
    m.querySelector('input').onchange = function (e) { addFiles(owner, e.target.files).then(draw); e.target.value = ''; };
    draw();
  }
  function foldBtn(owner) { if (counts[owner] == null) refreshCount(owner); return '<button type="button" class="fold" data-fold="' + owner + '" title="Баримтын хавтас">📁 <em>' + (counts[owner] || 0) + '</em></button>'; }

  /* ---- receivables view ---- */
  function recvHtml() {
    var s = load(), t = today(), sumA = 0, sumI = 0, sumR = 0;
    var rows = s.recv.map(function (r) {
      var p = plan(r, paidOf(r), t); sumA += r.amount; sumI += p.totalInterest; sumR += p.remaining;
      var pct = p.total ? Math.round((p.total - p.remaining) / p.total * 100) : 0;
      return '<div class="row"><div class="who"><b>' + esc(r.name) + '</b><small>' + esc(r.date) + ' · ' + r.months + ' сар · сарын ' + r.rate + '%' + (r.note ? ' · ' + esc(r.note) : '') + '</small></div>' +
        '<div class="kv"><small>Зээлдүүлсэн</small><b>' + money(r.amount) + '</b></div><div class="kv"><small>Сар бүр авах</small><b>' + money(p.monthly) + '</b></div>' +
        '<div class="kv"><small>' + (p.remaining ? 'Дараагийн төлөлт' : 'Төлөв') + '</small><b>' + (p.remaining ? esc(p.next) : 'Бүрэн авсан') + '</b></div>' +
        '<div class="kv"><small>Авах үлдэгдэл</small><b>' + money(p.remaining) + '</b><i class="bar"><s style="width:' + pct + '%"></s></i></div>' +
        '<div class="act">' + foldBtn('recv:' + r.id) + '<button type="button" data-pay="' + r.id + '">+ Төлөлт</button><button type="button" data-edit="' + r.id + '">Засах</button><button type="button" data-rm="' + r.id + '" aria-label="Устгах">×</button></div></div>';
    }).join('');
    var e = editing && editing !== 'new' ? s.recv.find(function (r) { return r.id === editing; }) : null;
    var form = editing ? '<form class="frm"><label>Хэнд зээлдүүлсэн<input name="name" required maxlength="80" value="' + esc(e ? e.name : '') + '"></label>' +
      '<label>Дүн (₮)<input name="amount" type="number" min="1" step="1" required value="' + (e ? e.amount : '') + '"></label>' +
      '<label>Сарын хүү (%)<input name="rate" type="number" min="0" max="100" step="0.1" value="' + (e ? e.rate : 0) + '"></label>' +
      '<label>Зээлдүүлсэн огноо<input name="date" type="date" required value="' + (e ? e.date : today()) + '"></label>' +
      '<label>Хугацаа (сар)<input name="months" type="number" min="1" max="600" required value="' + (e ? e.months : 12) + '"></label>' +
      '<label>Сар бүрийн төлөх өдөр<input name="payday" type="number" min="1" max="31" required value="' + (e ? e.payday : Number(today().slice(8))) + '"></label>' +
      '<label class="w">Тэмдэглэл<input name="note" maxlength="200" value="' + esc(e ? e.note : '') + '"></label>' +
      (e ? '' : '<label class="w">Баталгаажуулсан баримт (заавал биш)<input name="files" type="file" accept="image/*,application/pdf" multiple></label>') +
      '<div class="w btns"><button type="button" data-cancel>Болих</button><button type="submit" class="pri">Хадгалах</button></div></form>' : '';
    return '<div class="hd"><div><h3>Авлага</h3><p>Бусдад зээлдүүлсэн мөнгө, хүү, сар бүрийн төлөлт. Баримтууд 📁 хавтас дотор нуугдана.</p></div><button type="button" class="pri" data-new>+ Авлага нэмэх</button></div>' +
      '<div class="tot3"><div><small>Нийт зээлдүүлсэн</small><b>' + money(sumA) + '</b></div><div><small>Хүүгийн орлого</small><b>' + money(sumI) + '</b></div><div><small>Авах үлдэгдэл</small><b>' + money(sumR) + '</b></div></div>' +
      form + (rows || (editing ? '' : '<p class="empty">Одоогоор авлага бүртгээгүй байна.</p>'));
  }
  function bindRecv(card) {
    card.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return; var s = load();
      if (b.hasAttribute('data-new')) { editing = 'new'; draw(); }
      else if (b.hasAttribute('data-cancel')) { editing = null; draw(); }
      else if (b.dataset.edit) { editing = b.dataset.edit; draw(); }
      else if (b.dataset.rm && confirm('Энэ авлагыг устгах уу?')) { s.recv = s.recv.filter(function (r) { return r.id !== b.dataset.rm; }); save(s); draw(); }
      else if (b.dataset.pay) { var r = s.recv.find(function (x) { return x.id === b.dataset.pay; }), v = Math.round(Number(prompt('Хэдэн төгрөг авсан бэ?', plan(r, paidOf(r), today()).monthly))); if (v > 0) { (r.payments = r.payments || []).push({ id: uid(), date: today(), amount: v }); save(s); draw(); } }
    });
    card.addEventListener('submit', function (ev) {
      ev.preventDefault(); var f = ev.target.elements, s = load(), id = editing === 'new' ? uid() : editing;
      var r = { id: id, name: f.name.value.trim(), amount: Math.round(Number(f.amount.value)), rate: Math.min(100, Math.max(0, Number(f.rate.value) || 0)), date: f.date.value, months: Math.max(1, Math.round(Number(f.months.value))), payday: Math.min(31, Math.max(1, Math.round(Number(f.payday.value)))), note: f.note.value.trim() };
      var old = s.recv.find(function (x) { return x.id === id; }); r.payments = old ? old.payments : [];
      s.recv = old ? s.recv.map(function (x) { return x.id === id ? r : x; }) : s.recv.concat(r); save(s);
      var files = f.files && f.files.files; editing = null; (files && files.length ? addFiles('recv:' + id, files) : Promise.resolve()).then(draw);
    });
  }

  /* ---- debt interest terms ---- */
  function termsHtml() {
    var s = load(), t = today(), list = debts();
    if (!list.length) return '<div class="hd"><div><h3>Хүү ба сарын төлөлт</h3><p>Өр нэмсний дараа энд хүү, сар бүрийн төлөх өдрийг тохируулна.</p></div></div>';
    return '<div class="hd"><div><h3>Хүү ба сарын төлөлт</h3><p>Өр бүрийн сарын хүү, хугацаа, төлөх өдрийг оруулбал сар бүр хэд төлөхийг бодно.</p></div></div>' + list.map(function (d) {
      var tm = s.terms[d.id] || {}, paid = (d.payments || []).reduce(function (a, p) { return a + p.amount; }, 0);
      var p = plan({ amount: d.amount, rate: tm.rate || 0, months: tm.months || 12, payday: tm.payday, date: d.date }, paid, t);
      return '<div class="row trm" data-debt="' + esc(d.id) + '"><div class="who"><b>' + esc(d.creditor || d.note || 'Өр') + '</b><small>' + money(d.amount) + ' · ' + esc(d.date) + '</small></div>' +
        '<label>Сарын хүү %<input data-t="rate" type="number" min="0" max="100" step="0.1" value="' + (tm.rate || 0) + '"></label>' +
        '<label>Хугацаа (сар)<input data-t="months" type="number" min="1" max="600" value="' + (tm.months || 12) + '"></label>' +
        '<label>Төлөх өдөр<input data-t="payday" type="number" min="1" max="31" value="' + (tm.payday || Number(String(d.date).slice(8, 10)) || 1) + '"></label>' +
        '<div class="kv"><small>Сар бүр төлөх</small><b>' + money(p.monthly) + '</b></div><div class="kv"><small>Нийт хүү</small><b>' + money(p.totalInterest) + '</b></div>' +
        '<div class="kv"><small>Дараагийн төлөлт</small><b>' + (p.remaining ? esc(p.next) : 'Төлөгдсөн') + '</b></div><div class="act">' + foldBtn('debt:' + d.id) + '</div></div>';
    }).join('');
  }
  function bindTerms(card) {
    card.addEventListener('change', function (ev) {
      var k = ev.target.dataset.t, row = ev.target.closest('[data-debt]'); if (!k || !row) return;
      var s = load(), id = row.dataset.debt, tm = s.terms[id] || {}, v = Number(ev.target.value) || 0;
      tm[k] = k === 'rate' ? Math.min(100, Math.max(0, v)) : k === 'payday' ? Math.min(31, Math.max(1, Math.round(v))) : Math.max(1, Math.round(v));
      s.terms[id] = tm; save(s); draw();
    });
  }

  function onFold(ev) { var f = ev.target.closest('[data-fold]'); if (!f) return; var row = f.closest('.row'), n = row && row.querySelector('.who b'); folder(f.dataset.fold, n ? n.textContent : ''); }
  function card(id, cls, bind) { var c = D.getElementById(id); if (c) return c; c = D.createElement('article'); c.id = id; c.className = 'panel mmLend ' + cls; c.addEventListener('click', onFold); bind(c); return c; }
  var sig = '';
  function draw() {
    var r = D.getElementById('mmRecv'), t = D.getElementById('mmTerms');
    if (r) r.innerHTML = recvHtml(); if (t) t.innerHTML = termsHtml(); sig = debtSig();
  }
  function debtSig() { return JSON.stringify(debts().map(function (d) { return [d.id, d.amount, (d.payments || []).length]; })); }

  function navBtn() {
    var nav = D.querySelector('aside nav'), deb = nav && nav.querySelector('button[data-nav="debts"]'); if (!deb) return;
    var b = nav.querySelector('[data-mm-nav="recv"]');
    if (!b) { b = D.createElement('button'); b.type = 'button'; b.dataset.mmNav = 'recv';
      b.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="m2 16 6 6"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3"/></svg>Авлага';
      b.addEventListener('click', function () { mode = true; pending = true; deb.click(); D.documentElement.classList.add('mm-recv'); mount(); }); }
    if (b.previousElementSibling !== deb) deb.after(b);
    b.classList.toggle('active', mode); if (mode) deb.classList.remove('active');
  }
  D.addEventListener('click', function (e) { var n = e.target.closest && e.target.closest('aside button[data-nav]'); if (n && mode && !n.matches('[data-mm-nav]') && !(e.isTrusted === false && n.dataset.nav === 'debts')) { mode = false; D.documentElement.classList.remove('mm-recv'); } }, true);
  D.addEventListener('click', function (e) { var o = e.target.closest && e.target.closest('aside [data-mm-nav]'); if (o && mode && o.dataset.mmNav !== 'recv') { mode = false; D.documentElement.classList.remove('mm-recv'); } }, true);

  function mount() {
    navBtn();
    var w = D.querySelector('section.v_debts'), o = D.querySelector('section.v_overview');
    if (o) {
      var oldTerms = D.getElementById('mmTerms'); if (oldTerms) oldTerms.remove();
      var existing = D.getElementById('mmRecv'), fresh = !existing;
      var r = card('mmRecv', 'mmRecvCard', bindRecv);
      if (r.parentNode !== o) o.appendChild(r);
      if (fresh || sig !== debtSig()) draw();
      return;
    }
    if (!w) { ['mmRecv', 'mmTerms'].forEach(function (i) { var c = D.getElementById(i); if (c) c.remove(); }); if (mode && !pending) { mode = false; D.documentElement.classList.remove('mm-recv'); } return; }
    pending = false; var anchor = w.querySelector(':scope > .debtPanel'), fresh = false;
    var r = card('mmRecv', 'mmRecvCard', bindRecv), t = card('mmTerms', 'mmTermsCard', bindTerms);
    if (!r.isConnected || !t.isConnected) fresh = true;
    if (anchor) { if (anchor.nextElementSibling !== t) anchor.after(t); if (t.nextElementSibling !== r) t.after(r); } else { if (!t.isConnected) w.appendChild(t); if (!r.isConnected) w.appendChild(r); }
    if (fresh || sig !== debtSig()) draw();
  }
  var q = false;
  new MutationObserver(function () { if (q) return; q = true; requestAnimationFrame(function () { q = false; mount(); }); }).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  mount();
})();
