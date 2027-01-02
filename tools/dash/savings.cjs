/* Savings menu (Хадгаламж): named goals with a target; money put in is held out of «Мөнгөний үлдэгдэл».
   Data: localStorage mm-savings. The compiled app subtracts held() from its cash total via window.__mmSavingsHeld. */
(function () {
  var MAX = 1e12;
  function isDate(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v; }
  function amountOf(v) { var n = Number(v); if (!Number.isSafeInteger(n) || n <= 0 || n > MAX) throw Error('Мөнгөн дүнгээ зөв оруулна уу.'); return n; }
  function goals(state) { return state && Array.isArray(state.goals) ? state.goals : []; }
  function saved(goal) { return Math.max(0, ((goal && goal.moves) || []).reduce(function (a, m) { var n = Math.max(0, Number(m.amount) || 0); return a + (m.kind === 'out' ? -n : n); }, 0)); }
  /* Money sitting in all savings: this is what the cash balance is reduced by. */
  function held(state) { return goals(state).reduce(function (a, g) { return a + saved(g); }, 0); }
  function monthsLeft(today, due) {
    if (!isDate(today) || !isDate(due) || due <= today) return 1;
    var a = today.split('-').map(Number), b = due.split('-').map(Number);
    return Math.max(1, (b[0] - a[0]) * 12 + (b[1] - a[1]) + (b[2] > a[2] ? 1 : 0));
  }
  function stats(goal, today) {
    var s = saved(goal), target = Math.max(0, Number(goal.target) || 0), remaining = Math.max(0, target - s);
    return { saved: s, target: target, remaining: remaining, percent: target ? Math.min(100, Math.floor(s / target * 100)) : 0,
      monthly: goal.due && remaining ? Math.ceil(remaining / monthsLeft(today, goal.due)) : 0, overdue: !!(goal.due && remaining && isDate(today) && goal.due < today) };
  }
  function withGoal(state, id, fn) {
    var found = false, list = goals(state).map(function (g) { if (g.id !== id) return g; found = true; return fn(g); });
    if (!found) throw Error('Хадгаламж олдсонгүй.');
    return { goals: list };
  }
  /* available = cash balance still free (after what is already held). */
  function deposit(state, id, amount, available, date, moveId) {
    var n = amountOf(amount);
    if (!(Number(available) >= n)) throw Error('Мөнгөний үлдэгдэл хүрэлцэхгүй байна.');
    return withGoal(state, id, function (g) { return Object.assign({}, g, { moves: (g.moves || []).concat({ id: moveId, date: date, amount: n, kind: 'in' }) }); });
  }
  function withdraw(state, id, amount, date, moveId) {
    var n = amountOf(amount);
    return withGoal(state, id, function (g) {
      if (n > saved(g)) throw Error('Хадгаламжид байгаа мөнгөнөөс их дүн авах боломжгүй.');
      return Object.assign({}, g, { moves: (g.moves || []).concat({ id: moveId, date: date, amount: n, kind: 'out' }) });
    });
  }
  function goalFrom(input, old, id, today) {
    var name = String(input.name || '').trim().slice(0, 80);
    if (!name) throw Error('Хадгаламжийн нэрээ оруулна уу.');
    var due = input.due ? String(input.due) : '';
    if (due && !isDate(due)) throw Error('Зорилтот огноо буруу байна.');
    return { id: id, name: name, target: amountOf(input.target), due: due, created: old ? old.created : today, moves: old ? old.moves || [] : [] };
  }
  var api = { saved: saved, held: held, stats: stats, monthsLeft: monthsLeft, deposit: deposit, withdraw: withdraw, goalFrom: goalFrom };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.__mmSavings = api;

  var D = document, KEY = 'mm-savings', mode = false, pending = false, editing = null, moving = null, error = '';
  function load() { try { var v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { goals: Array.isArray(v.goals) ? v.goals : [] }; } catch (e) { return { goals: [] }; } }
  function refresh() { if (window.__mmRefresh) window.__mmRefresh(); }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new Event('mm-savings-change')); refresh(); }
  window.__mmSavingsHeld = function () { return held(load()); };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return Math.round(n || 0).toLocaleString('en-US') + ' ₮'; }
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ulaanbaatar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  function uid() { return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2); }
  /* Cash still free to move: the app's own total (window.__mmCash) minus what savings already hold. */
  function available(s) { return typeof window.__mmCash === 'number' ? window.__mmCash - held(s) : null; }

  function html() {
    var s = load(), t = today(), free = available(s), sumS = 0, sumT = 0;
    var rows = s.goals.map(function (g) {
      var st = stats(g, t), id = esc(g.id); sumS += st.saved; sumT += st.target;
      var move = moving && moving.id === g.id ? '<form class="frm mv" data-move="' + id + '"><label class="w">' + (moving.kind === 'in' ? 'Хадгаламжид хийх дүн (₮)' : 'Буцааж авах дүн (₮)') +
        '<input name="amount" type="number" min="1" step="1" required autofocus aria-describedby="mmSaveHint"></label><p class="w hint" id="mmSaveHint">' +
        (moving.kind === 'in' ? 'Мөнгөний үлдэгдлээс хасагдана. Боломжит үлдэгдэл: ' + (free == null ? '—' : money(free)) : 'Мөнгөний үлдэгдэлд буцаж нэмэгдэнэ. Хадгаламжид: ' + money(st.saved)) +
        '</p><div class="w btns"><button type="button" data-cancel>Болих</button><button type="submit" class="pri">' + (moving.kind === 'in' ? 'Мөнгө хийх' : 'Буцааж авах') + '</button></div></form>' : '';
      return '<div class="row" data-goal="' + id + '"><div class="who"><b>' + esc(g.name) + '</b><small>' + (g.due ? 'Зорилтот огноо ' + esc(g.due) + (st.overdue ? ' · хугацаа өнгөрсөн' : '') : 'Хугацаагүй') + '</small></div>' +
        '<div class="kv"><small>Хадгалсан</small><b>' + money(st.saved) + '</b><i class="bar" role="progressbar" aria-label="' + esc(g.name) + ' биелэлт" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + st.percent + '"><s style="width:' + st.percent + '%"></s></i></div>' +
        '<div class="kv"><small>Зорилго</small><b>' + money(st.target) + '</b></div>' +
        '<div class="kv"><small>Биелэлт</small><b>' + st.percent + '%</b></div>' +
        '<div class="kv"><small>' + (st.remaining ? (g.due ? 'Сар бүр хийх' : 'Дутуу') : 'Төлөв') + '</small><b>' + (st.remaining ? money(g.due ? st.monthly : st.remaining) : 'Зорилгодоо хүрсэн') + '</b></div>' +
        '<div class="act"><button type="button" class="pri" data-in="' + id + '">+ Мөнгө хийх</button><button type="button" data-out="' + id + '"' + (st.saved ? '' : ' disabled') + '>Буцааж авах</button><button type="button" data-edit="' + id + '">Засах</button><button type="button" data-rm="' + id + '" aria-label="' + esc(g.name) + ' хадгаламжийг устгах">×</button></div></div>' + move;
    }).join('');
    var e = editing && editing !== 'new' ? s.goals.find(function (g) { return g.id === editing; }) : null;
    var form = editing ? '<form class="frm" data-goal-form><label>Хадгаламжийн нэр<input name="name" required maxlength="80" placeholder="Жишээ: Аялал" value="' + esc(e ? e.name : '') + '"></label>' +
      '<label>Зорилгын дүн (₮)<input name="target" type="number" min="1" step="1" required value="' + (e ? e.target : '') + '"></label>' +
      '<label>Зорилтот огноо (заавал биш)<input name="due" type="date" value="' + esc(e ? e.due : '') + '"></label>' +
      '<div class="w btns"><button type="button" data-cancel>Болих</button><button type="submit" class="pri">Хадгалах</button></div></form>' : '';
    return '<div class="hd"><div><h3>Хадгаламж</h3><p>Нэртэй, зорилготой хадгаламж үүсгэнэ. Мөнгө хийхэд Мөнгөний үлдэгдлээс хасагдаж, буцааж авахад эргэн нэмэгдэнэ.</p></div><button type="button" class="pri" data-new>+ Хадгаламж үүсгэх</button></div>' +
      '<div class="tot3"><div><small>Нийт хадгалсан</small><b>' + money(sumS) + '</b></div><div><small>Нийт зорилго</small><b>' + money(sumT) + '</b></div><div><small>Мөнгөний үлдэгдэл</small><b>' + (free == null ? '—' : money(free)) + '</b></div></div>' +
      (error ? '<p class="err" role="alert">' + esc(error) + '</p>' : '') + form + (rows || (editing ? '' : '<p class="empty">Одоогоор хадгаламж үүсгээгүй байна.</p>'));
  }
  function draw() { var c = D.getElementById('mmSave'); if (!c) return; c.innerHTML = html(); var a = c.querySelector('[autofocus]'); if (a) a.focus(); }
  function bind(card) {
    card.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return; var s = load(); error = '';
      if (b.hasAttribute('data-new')) { editing = 'new'; moving = null; }
      else if (b.hasAttribute('data-cancel')) { editing = null; moving = null; }
      else if (b.dataset.edit) { editing = b.dataset.edit; moving = null; }
      else if (b.dataset.in) { moving = { id: b.dataset.in, kind: 'in' }; editing = null; }
      else if (b.dataset.out) { moving = { id: b.dataset.out, kind: 'out' }; editing = null; }
      else if (b.dataset.rm) {
        var g = s.goals.find(function (x) { return x.id === b.dataset.rm; }), has = g ? saved(g) : 0;
        if (!g || !confirm('«' + g.name + '» хадгаламжийг устгах уу?' + (has ? ' Доторх ' + money(has) + ' Мөнгөний үлдэгдэлд буцаж нэмэгдэнэ.' : ''))) return;
        save({ goals: s.goals.filter(function (x) { return x.id !== g.id; }) }); moving = null; editing = null;
      } else return;
      draw();
    });
    card.addEventListener('submit', function (ev) {
      ev.preventDefault(); var f = ev.target, s = load(); error = '';
      try {
        if (f.hasAttribute('data-goal-form')) {
          var id = editing === 'new' ? uid() : editing, old = s.goals.find(function (g) { return g.id === id; });
          var g = goalFrom({ name: f.elements.name.value, target: f.elements.target.value, due: f.elements.due.value }, old, id, today());
          save({ goals: old ? s.goals.map(function (x) { return x.id === id ? g : x; }) : s.goals.concat(g) }); editing = null;
        } else if (f.dataset.move && moving) {
          var v = f.elements.amount.value;
          if (moving.kind === 'in') { var free = available(s); if (free == null) throw Error('Апп бэлэн болоогүй байна. Дахин оролдоно уу.'); save(deposit(s, moving.id, v, free, today(), uid())); }
          else save(withdraw(s, moving.id, v, today(), uid()));
          moving = null;
        }
      } catch (e) { error = e && e.message || 'Алдаа гарлаа.'; }
      draw();
    });
  }

  function off() { mode = false; D.documentElement.classList.remove('mm-save'); }
  function navBtn() {
    var nav = D.querySelector('aside nav'), deb = nav && nav.querySelector('button[data-nav="debts"]'); if (!deb) return;
    var b = nav.querySelector('[data-mm-nav="save"]'), prev = nav.querySelector('[data-mm-nav="recv"]') || deb;
    if (!b) { b = D.createElement('button'); b.type = 'button'; b.dataset.mmNav = 'save';
      b.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/></svg>Хадгаламж';
      b.addEventListener('click', function () { mode = true; pending = true; editing = null; moving = null; error = ''; deb.click(); D.documentElement.classList.add('mm-save'); mount(); draw(); }); }
    if (b.previousElementSibling !== prev) prev.after(b);
    b.classList.toggle('active', mode); if (mode) deb.classList.remove('active');
  }
  /* Leaving for any other menu (the app's own or another add-on's) closes this view. */
  D.addEventListener('click', function (e) {
    if (!mode || !e.target.closest) return;
    var n = e.target.closest('aside button[data-nav]'), other = e.target.closest('aside [data-mm-nav]');
    if (other ? other.dataset.mmNav !== 'save' : n && !(e.isTrusted === false && n.dataset.nav === 'debts')) off();
  }, true);

  function mount() {
    navBtn();
    var w = D.querySelector('section.v_debts'), o = D.querySelector('section.v_overview'), c = D.getElementById('mmSave');
    if (o) {
      var fresh = !c;
      if (!c) { c = D.createElement('article'); c.id = 'mmSave'; c.className = 'panel mmLend mmSaveCard'; bind(c); }
      if (c.parentNode !== o) o.appendChild(c);
      if (fresh) draw();
      return;
    }
    if (!w) { if (c) c.remove(); if (mode && !pending) off(); return; }
    pending = false;
    if (!c) { c = D.createElement('article'); c.id = 'mmSave'; c.className = 'panel mmLend mmSaveCard'; bind(c); }
    var fresh = !c.isConnected, prev = D.getElementById('mmRecv');
    if (!prev || prev.parentNode !== w) prev = w.querySelector(':scope > .debtPanel');
    if (prev) { if (c.previousElementSibling !== prev) prev.after(c); } else if (fresh) w.appendChild(c);
    if (fresh) draw();
  }
  var q = false;
  new MutationObserver(function () { if (q) return; q = true; requestAnimationFrame(function () { q = false; mount(); }); }).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('storage', function (e) { if (e.key === KEY) draw(); });
  window.addEventListener('mm-savings-change', draw);
  mount();
  if (held(load()) > 0) refresh();
})();
