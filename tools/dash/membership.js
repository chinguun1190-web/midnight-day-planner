(function () {
  var D = document, state = null, mode = '', users = [], page = 0, search = '', request = 0;
  function api() { return parent.__mmMembership; }
  function escape(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function(c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function date(v) { return v ? new Date(v).toLocaleString('mn-MN') : '—'; }
  function local(v) { if (!v) return ''; var d = new Date(v); return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,16); }
  function message(text) { var e = D.querySelector('#mmSheet .mm-member-message'); if(e) e.textContent = text; }
  function target() { return D.querySelector('#mmSheet .bd'); }
  function status(s) { return s.status === 'active' ? 'Pro · Идэвхтэй' : s.status === 'trial' ? 'Үнэгүй туршилт' : s.status === 'expired' ? 'Pro хугацаа дууссан · Free' : 'Free'; }
  function tabs() {
    var tb = D.querySelector('#mmSheet .tb'); if(!tb || !state) return;
    [['plan','Миний багц'],['admin','Хэрэглэгчид']].forEach(function(t) {
      var old = tb.querySelector('[data-member-tab="'+t[0]+'"]');
      if(t[0] === 'admin' && !state.isAdmin) { if(old) old.remove(); return; }
      if(!old) { var b = D.createElement('button'); b.dataset.memberTab=t[0]; b.textContent=t[1]; tb.appendChild(b); }
    });
  }
  window.__mmMembershipSync = function(s) { state=s; tabs(); if(!s) { mode=''; users=[]; var sheet=D.getElementById('mmSheet'); if(sheet) sheet.remove(); } else if(mode==='plan') showPlan(); };
  function activate(m) { mode=m; request++; D.querySelectorAll('#mmSheet .tb button').forEach(function(b) { b.classList.toggle('on',b.dataset.memberTab===m); }); }
  async function showPlan() {
    var bd=target(), a=api(); if(!bd || !a) return; activate('plan'); var r=request;
    bd.innerHTML='<h4>Миний багц</h4><p class="mm-member-message" role="status">Уншиж байна…</p>';
    try { var s=await a.get(); if(r!==request || mode!=='plan' || !bd.isConnected) return; state=s;
      bd.innerHTML='<h4>'+escape(status(s))+'</h4><div class="mm-member-list"><div class="mm-member-row"><div class="nm">Үнэгүй туршилт дуусах<small>'+escape(date(s.trialEndsAt))+'</small></div></div>'+(s.assignedPlan==='pro'?'<div class="mm-member-row"><div class="nm">Pro багц дуусах<small>'+escape(date(s.expiresAt))+'</small></div></div>':'')+'<div class="mm-member-row"><div class="nm">Үлдсэн хугацаа</div><strong>'+s.daysLeft+' хоног</strong></div></div><p class="mm-member-message" role="status"></p>'; tabs();
    } catch(e) { message('Багцын мэдээллийг уншиж чадсангүй. Дахин оролдоно уу.'); }
  }
  async function showMembers() {
    var bd=target(), a=api(); if(!bd || !a || !state || !state.isAdmin) return; activate('admin'); var r=request;
    bd.innerHTML='<h4>Хэрэглэгчид</h4><form class="mm-member-toolbar"><input class="mm-member-search" type="search" aria-label="Хэрэглэгч хайх" placeholder="Имэйл эсвэл нэр" maxlength="200" value="'+escape(search)+'"><button class="act" type="submit">Хайх</button></form><div class="mm-member-list"></div><p class="mm-member-message" role="status">Уншиж байна…</p>';
    bd.querySelector('form').onsubmit=function(e) { e.preventDefault(); search=bd.querySelector('input').value; page=0; showMembers(); };
    try { var result=await a.list({search:search,page:page}); if(r!==request || mode!=='admin' || !bd.isConnected) return; users=result.users;
      bd.querySelector('.mm-member-list').innerHTML=users.map(function(u,i) { return '<div class="mm-member-row"><div class="nm">'+escape(u.email || u.display_name)+'<small>'+escape(u.display_name)+' · '+(u.email_confirmed_at?'Баталгаажсан':'Баталгаажаагүй')+'</small><small>Бүртгүүлсэн: '+escape(date(u.created_at))+'</small></div><span class="mm-member-state">'+(u.plan==='pro'?'Pro':'Free')+'</span><button class="act" data-member-edit="'+i+'">Засах</button></div>'; }).join('');
      message(users.length?'':'Хэрэглэгч олдсонгүй.');
      var foot=D.createElement('div'); foot.className='mm-member-foot'; foot.innerHTML='<button class="act" data-member-prev '+(page===0?'disabled':'')+'>←</button><span>Нийт '+result.total+' · '+(page+1)+' / '+Math.max(1,Math.ceil(result.total/25))+'</span><button class="act" data-member-next '+((page+1)*25>=result.total?'disabled':'')+'>→</button>'; bd.appendChild(foot);
    } catch(e) { console.error('Membership list:', e.message); message('Жагсаалтыг уншиж чадсангүй. Админ эрхээ шалгаад дахин оролдоно уу.'); }
  }
  function edit(u) {
    var bd=target(); if(!bd || !u) return; request++;
    bd.innerHTML='<button class="act mm-member-back" data-member-back>← Буцах</button><h4>Багц өөрчлөх</h4><p class="mm-member-message">'+escape(u.email)+'</p><form class="mm-membership-form"><label>Багц<select name="plan"><option value="free">Free</option><option value="pro">Pro</option></select></label><label>Үнэгүй туршилт дуусах<input name="trial" type="datetime-local" required value="'+local(u.trial_ends_at)+'"></label><label>Pro багц дуусах<input name="expiry" type="datetime-local" value="'+local(u.expires_at)+'"></label><button class="act" type="submit">Хадгалах</button><p class="mm-member-message" role="status"></p></form>';
    var form=bd.querySelector('form'), plan=form.elements.plan, expiry=form.elements.expiry; plan.value=u.plan;
    function toggle() { expiry.required=plan.value==='pro'; expiry.disabled=plan.value!=='pro'; } toggle(); plan.onchange=toggle;
    form.onsubmit=async function(e) { e.preventDefault(); var save=form.querySelector('button[type="submit"]'); if(save.disabled) return;
      if(!confirm((u.email || u.display_name)+' хэрэглэгчийн багц, хугацааг өөрчлөх үү?')) return;
      save.disabled=true; message('Хадгалж байна…');
      try { await api().update({userId:u.id,plan:plan.value,trialEndsAt:new Date(form.elements.trial.value).toISOString(),expiresAt:plan.value==='pro'?new Date(expiry.value).toISOString():null});
        var s=await api().get(); state=s; message('Хадгаллаа.'); if(bd.isConnected) { var notice=D.createElement('p'); notice.className='mm-member-message'; notice.setAttribute('role','status'); await showMembers(); notice.textContent='Өөрчлөлт хадгалагдлаа.'; var current=target(); if(current) current.prepend(notice); }
      } catch(e) { message('Хадгалж чадсангүй. Эрх болон хугацаагаа шалгаад дахин оролдоно уу.'); } finally { save.disabled=false; }
    };
  }
  D.addEventListener('click',function(e) { var t=e.target; if(!t.closest) return; var b=t.closest('[data-member-tab]');
    if(b) { if(b.dataset.memberTab==='plan') showPlan(); else { page=0; showMembers(); } return; }
    if(t.closest('#mmSheet [data-t]')) { mode=''; request++; return; }
    if(b=t.closest('[data-member-edit]')) return edit(users[+b.dataset.memberEdit]);
    if(t.closest('[data-member-prev]')) { page=Math.max(0,page-1); showMembers(); }
    if(t.closest('[data-member-next]')) { page++; showMembers(); }
    if(t.closest('[data-member-back]')) showMembers();
  });
  new MutationObserver(function() { tabs(); if(!D.getElementById('mmSheet')) { mode=''; request++; users=[]; } }).observe(D.body,{childList:true,subtree:true});
})();