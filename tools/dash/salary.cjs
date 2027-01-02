/* Monthly salary mode: worked-day calendar, payday mark and meal-money option (stored in localStorage mm-salary) */
(function (root) {
  var KEY = 'mm-salary';
  var DEF = { enabled: false, salary: 0, payday: 25, meal: 'none', mealAmount: 0, days: {} };

  function daysIn(ym) { var p = ym.split('-').map(Number); return new Date(Date.UTC(p[0], p[1], 0)).getUTCDate(); }
  function paydayDate(ym, payday) { var n = daysIn(ym), d = Math.min(Math.max(1, payday | 0), n); return ym + '-' + String(d).padStart(2, '0'); }
  // Rules: worked days counted in the month; meal 'deduct' subtracts days×amount from salary;
  // 'daily' pays days×amount on top as separate cash; 'none' ignores meal money.
  function compute(s, ym, records) {
    var worked = Object.keys(s.days || {}).filter(function (d) { return s.days[d] && d.slice(0, 7) === ym; }).length;
    var meal = s.meal === 'none' ? 0 : worked * (Number(s.mealAmount) || 0);
    var salary = Number(s.salary) || 0;
    var deducted = s.meal === 'deduct' ? Math.min(meal, salary) : 0;
    var paid = (records || []).filter(function (r) { return (r.type === 'payroll' || r.type === 'salary') && r.date && r.date.slice(0, 7) === ym; }).reduce(function (sum, r) { return sum + (Number(r.amount) || 0); }, 0);
    return { worked: worked, mealTotal: meal, deducted: deducted, allowance: s.meal === 'daily' ? meal : 0,
      paid: paid, net: salary - deducted - paid, payday: paydayDate(ym, s.payday) };
  }
  function applyCalendarMode(section, state) { section.classList.toggle('mm-monthly-calendar', !!state.enabled); }
  var api = { applyCalendarMode: applyCalendarMode, compute: compute, paydayDate: paydayDate, daysIn: daysIn };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  var D = document, ym = window.__mmClock.today().slice(0, 7);
  function load() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return Object.assign({}, DEF, v || {}, { days: (v && v.days) || {} }); } catch (e) { return Object.assign({}, DEF, { days: {} }); } }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  function money(n) { return Math.round(n).toLocaleString('en-US') + ' ₮'; }
  function today() { return window.__mmClock.today(); }
  function monthLabel(m) { var p = m.split('-'); return p[0] + ' оны ' + Number(p[1]) + '-р сар'; }
  function records() { try { var seed = JSON.parse(D.getElementById('offline-data').textContent); var v = JSON.parse(localStorage.getItem('minii-mungu-offline-v1:' + seed.instance) || 'null'); return (v && v.records) || seed.records || []; } catch (e) { return []; } }
  var lastRecords = '';

  function render(card) {
    var rows = records(); lastRecords = JSON.stringify(rows);
    var s = load();
    var section = card.closest('section.v_work'); if (section) applyCalendarMode(section, s);
    var r = compute(s, ym, rows), n = daysIn(ym), off = (new Date(ym + '-01T00:00:00Z').getUTCDay() + 6) % 7, t = today();
    var cells = '';
    for (var i = 0; i < off; i++) cells += '<span class="e"></span>';
    for (var d = 1; d <= n; d++) {
      var k = ym + '-' + String(d).padStart(2, '0'), cls = (s.days[k] ? ' on' : '') + (k === r.payday ? ' pay' : '') + (k === t ? ' now' : '');
      cells += '<button type="button" class="d' + cls + '" data-sal-day="' + k + '" aria-pressed="' + (!!s.days[k]) + '" aria-label="' + d + (k === r.payday ? ' · цалингийн өдөр' : '') + '" title="Давхар дарж бүртгэл нэмэх">' + d + (k === r.payday ? '<i>₮</i>' : '') + '</button>';
    }
    var mealRow = s.meal === 'deduct' ? '<div><small>Хоолны мөнгө суутгал</small><b>− ' + money(r.deducted) + '</b></div>'
      : s.meal === 'daily' ? '<div><small>Хоолны мөнгө (өдөр бүр)</small><b>+ ' + money(r.allowance) + '</b></div>' : '';
    card.innerHTML =
      '<div class="hd"><div><h3>Сарын цалингийн хуанли</h3><p>Ажилласан өдрөө дарж тэмдэглэ. ₮ тэмдэг — цалин буух өдөр.</p></div>' +
      '<label class="sw"><input type="checkbox" data-sal="enabled"' + (s.enabled ? ' checked' : '') + '> Сараар цалин авдаг</label></div>' +
      (s.enabled ?
      '<div class="cfg"><label>Сарын цалин<input type="number" min="0" step="1000" inputmode="numeric" data-sal="salary" value="' + (s.salary || '') + '" placeholder="2000000"></label>' +
      '<label>Цалин буух өдөр<input type="number" min="1" max="31" data-sal="payday" value="' + s.payday + '"></label>' +
      '<label>Хоолны мөнгөний төрөл<select data-sal="meal"><option value="none">Байхгүй</option><option value="deduct">Цалингаас суутгадаг</option><option value="daily">Өдөр бүр тодорхой мөнгө авдаг</option></select></label>' +
      (s.meal !== 'none' ? '<label>Өдрийн хоолны мөнгө<input type="number" min="0" step="500" inputmode="numeric" data-sal="mealAmount" value="' + (s.mealAmount || '') + '" placeholder="10000"></label>' : '') + '</div>' +
      '<div class="nav"><button type="button" data-sal-m="-1" aria-label="Өмнөх сар">‹</button><b>' + monthLabel(ym) + '</b><button type="button" data-sal-m="1" aria-label="Дараах сар">›</button></div>' +
      '<div class="wk"><span>Да</span><span>Мя</span><span>Лх</span><span>Пү</span><span>Ба</span><span>Бя</span><span>Ня</span></div><div class="grid">' + cells + '</div>' +
      '<div class="sum"><div><small>Ажилласан өдөр</small><b>' + r.worked + '</b></div><div><small>Сарын цалин</small><b>' + money(s.salary || 0) + '</b></div>' + mealRow +
      (r.paid ? '<div><small>Цалин авсан / урьдчилгаа</small><b>− ' + money(r.paid) + '</b></div>' : '') +
      '<div class="tot"><small>' + r.payday.slice(5).replace('-', '/') + '-нд гарт авах</small><b>' + money(r.net) + '</b></div></div>'
      : '<p class="off">Сараар тогтмол цалин авдаг бол асааж, ажилласан өдрүүд болон цалингийн өдрөө хуанли дээр тэмдэглээрэй.</p>');
    var sel = card.querySelector('select[data-sal="meal"]'); if (sel) sel.value = s.meal;
  }

  function bind(card) {
    var dayTimer = null;
    card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sal-day]'), m = e.target.closest('[data-sal-m]');
      if (b) {
        var k = b.dataset.salDay;
        if (dayTimer) clearTimeout(dayTimer);
        dayTimer = setTimeout(function () {
          dayTimer = null;
          var s = load();
          if (s.days[k]) delete s.days[k]; else s.days[k] = 1;
          save(s); render(card);
        }, 400);
      }
      if (m) { var p = ym.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1 + Number(m.dataset.salM), 1)); ym = d.toISOString().slice(0, 7); render(card); }
    });
    card.addEventListener('dblclick', function (e) {
      var b = e.target.closest('[data-sal-day]');
      if (!b) return;
      e.preventDefault();
      if (dayTimer) { clearTimeout(dayTimer); dayTimer = null; }
      if (typeof window.__mmOpenEntry === 'function') window.__mmOpenEntry('income', b.dataset.salDay);
    });
    card.addEventListener('change', function (e) {
      var f = e.target.dataset && e.target.dataset.sal; if (!f) return;
      var s = load(), v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (f === 'salary' || f === 'mealAmount') v = Math.max(0, Math.min(1e10, Number(v) || 0));
      if (f === 'payday') v = Math.max(1, Math.min(31, Math.round(Number(v) || 1)));
      s[f] = v; save(s); render(card);
    });
  }

  function mount() {
    var w = D.querySelector('section.v_work'), old = D.getElementById('mmSalary');
    if (!w) { if (old) old.remove(); return; }
    var anchor = w.querySelector(':scope > .middle');
    applyCalendarMode(w, load());
    if (old && old.parentNode === w && (!anchor || old.previousElementSibling === anchor)) { if (lastRecords !== JSON.stringify(records())) render(old); return; }
    var card = old || D.createElement('article');
    if (!old) { card.id = 'mmSalary'; card.className = 'panel mmSalary'; bind(card); render(card); }
    if (anchor) anchor.after(card); else w.appendChild(card);
  }
  var q = false;
  new MutationObserver(function () { if (q) return; q = true; requestAnimationFrame(function () { q = false; mount(); }); }).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('storage', function (e) { var c = D.getElementById('mmSalary'); if (e.key === KEY && c) render(c); });
  window.addEventListener('mm-salary-change', function(){var c=D.getElementById('mmSalary');if(c)render(c);});
  mount();
})(this);
