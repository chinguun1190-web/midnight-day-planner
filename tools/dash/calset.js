/* Dashboard calendar settings: choose what the calendar shows (stored in localStorage mm-calset) */
(function(){
  var K='mm-calset',DEF={work:true,debt:true,recv:true,salary:true,income:false,expense:false,trade:false};
  var L={work:'Ажилласан өдөр',debt:'Өр төлөх өдөр',recv:'Авлага авах өдөр',salary:'Цалингийн өдөр',income:'Орлого',expense:'Зарлага',trade:'Арилжааны ашиг/алдагдал'};
  function cfg(){try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(K)||'{}'))}catch(e){return Object.assign({},DEF)}}
  function scan(pre){var o=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf(pre)===0){try{o.push(JSON.parse(localStorage.getItem(k)))}catch(e){}}}return o}
  function short(n){var a=Math.abs(n);return(a>=1e6?(a/1e6).toFixed(1).replace('.0','')+'M':a>=1e3?Math.round(a/1e3)+'k':String(Math.round(a)))}
  function data(){var inc={},exp={},tr={};
    scan('minii-mungu-offline-v1:').forEach(function(d){(d&&d.records||[]).forEach(function(r){if(!r||!r.date)return;var a=Number(r.amount)||0;if(r.type==='income'||r.type==='payroll')inc[r.date]=(inc[r.date]||0)+a;if(r.type==='expense')exp[r.date]=(exp[r.date]||0)+a})});
    scan('my-trading-journal').forEach(function(d){(d&&d.trades||[]).forEach(function(t){if(t&&t.status==='closed'&&t.date)tr[t.date]=(tr[t.date]||0)+(Number(t.pnl)||0)})});
    var pay=null;try{var s=JSON.parse(localStorage.getItem('mm-salary')||'null');if(s&&s.enabled)pay=Number(s.payday)||25}catch(e){}
    var recv={};try{var lend=JSON.parse(localStorage.getItem('mm-lend')||'{}');if(window.__mmLend)recv=window.__mmLend.calendarReceivables(lend.recv)}catch(e){}
    return{inc:inc,exp:exp,tr:tr,pay:pay,recv:recv}}
  var busy=false;
  function paint(){if(busy)return;busy=true;try{
    var c=cfg();document.querySelectorAll('.panel.calendar').forEach(function(p){
      p.classList.toggle('mmNoWork',!c.work);p.classList.toggle('mmNoDebt',!c.debt);
      var t=p.querySelector('.panelTitle');if(t&&!t.querySelector('.mmCalGear')){var g=document.createElement('button');g.className='mmCalGear';g.type='button';g.title='Хуанлийн тохиргоо';g.textContent='⚙';g.onclick=function(e){e.stopPropagation();toggle(p)};t.appendChild(g)}
      var d=data(),btns=p.querySelectorAll('.days button');
      btns.forEach(function(b){var ds=(b.title||'').slice(0,10);if(!/^\d{4}-\d\d-\d\d$/.test(ds))return;
        var h='';var dim=new Date(+ds.slice(0,4),+ds.slice(5,7),0).getDate();
        if(c.salary&&d.pay&&+ds.slice(8)===Math.min(d.pay,dim))h+='<span class="p">₮</span>';
        var title=(b.title||'').split('\nАвлага:')[0];
        if(c.recv&&d.recv[ds]){h+='<span class="r">↙'+short(d.recv[ds].amount)+'</span>';title+='\nАвлага: '+d.recv[ds].names.join(', ')+' — '+d.recv[ds].amount.toLocaleString('en-US')+' ₮'}
        if(b.title!==title)b.title=title;
        if(c.income&&d.inc[ds])h+='<span class="i">+'+short(d.inc[ds])+'</span>';
        if(c.expense&&d.exp[ds])h+='<span class="e">−'+short(d.exp[ds])+'</span>';
        if(c.trade&&d.tr[ds])h+='<span class="t '+(d.tr[ds]>=0?'i':'e')+'">'+(d.tr[ds]>=0?'▲':'▼')+short(d.tr[ds])+'</span>';
        var m=b.querySelector('.mmCalMk');if(!h){if(m)m.remove();return}
        if(!m){m=document.createElement('div');m.className='mmCalMk';b.appendChild(m)}if(m.innerHTML!==h)m.innerHTML=h});
    })}finally{busy=false}}
  function toggle(p){var o=p.querySelector('.mmCalPop');if(o){o.remove();return}var c=cfg();o=document.createElement('div');o.className='mmCalPop';
    o.innerHTML='<b>Хуанлид харуулах</b>'+Object.keys(L).map(function(k){return'<label><input type="checkbox" data-k="'+k+'"'+(c[k]?' checked':'')+'> '+L[k]+'</label>'}).join('');
    o.onclick=function(e){e.stopPropagation()};
    o.onchange=function(e){var k=e.target.dataset.k;if(!k)return;var c=cfg();c[k]=e.target.checked;localStorage.setItem(K,JSON.stringify(c));paint()};
    p.appendChild(o)}
  document.addEventListener('click',function(){document.querySelectorAll('.mmCalPop').forEach(function(o){o.remove()})});
  paint();new MutationObserver(function(){paint()}).observe(document.documentElement,{childList:true,subtree:true});
  window.addEventListener('storage',paint);
  window.addEventListener('mm-lend-change',paint);
})();
