(function(){var D=document,MQ=window.matchMedia('(max-width:760px)'),MOB=MQ.matches,K=MOB?'mm-dash-m':'mm-dash';
var W=[
['welcome','.welcome','Мэндчилгээ','Огноо, өнөөдрийн товч',12],
['salary','.stats>.stat:nth-child(1)','Авах цалингийн үлдэгдэл','Ажлын бүртгэл',4],
['balance','.stats>.stat:nth-child(2)','Мөнгөний үлдэгдэл','Орлого, зарлага',4],
['expense','.stats>.stat:nth-child(3)','Энэ сарын зарлага','Орлого, зарлага',4],
['plan','.extSummary>.stat:nth-child(1)','Өнөөдрийн төлөвлөгөө','Төлөвлөгөө',6],
['trade','.extSummary>.stat:nth-child(2)','Арилжаа · энэ сар','Арилжаа',6],
['chart','.incomeChart','Орлого ба зарлагын график','Сүүлийн 8 сар',12],
['calendar','.middle>.calendar','Ажил ба төлбөрийн хуанли','Ажлын бүртгэл',6],
['spending','.middle>.spending','Мөнгө хаашаа явсан бэ?','Зарлагын ангилал',6],
['quick','.quick','Шуурхай бүртгэл','Товч үйлдлүүд',12],
['debt','.debtPanel','Өр, зээлийн хяналт','Өр, зээл цэснээс',12],
['history','.history','Гүйлгээний түүх','Орлого, зарлага цэснээс',12],
['receivables','#mmRecv','Авлага','Бусдад зээлдүүлсэн мөнгө',12],
['savings','#mmSave','Хадгаламж','Нэртэй, зорилготой хадгаламж',12],
['sonako','#mmSonakoDash','Sonako · AI хамтрагч','Самбараас яриа нээх',6]];
function defaults(){return MOB?{order:['welcome','balance','expense','plan','chart','calendar','savings','trade','receivables','sonako','quick','salary','spending','debt','history'],size:{salary:12,balance:6,expense:6,plan:12,trade:12,calendar:12,chart:12,spending:12,receivables:12,savings:12,sonako:12},hide:{salary:1,spending:1,debt:1,history:1,receivables:1,sonako:1}}:{layout:2,order:['welcome','balance','expense','plan','chart','calendar','savings','trade','receivables','sonako','quick','salary','spending','debt','history'],size:{balance:4,expense:4,plan:4,chart:6,calendar:6,trade:6,receivables:12,savings:6,sonako:6},hide:{salary:1,spending:1,debt:1,history:1,receivables:1,sonako:1}}}
var DEF=defaults();
function ld(){var s;try{s=JSON.parse(localStorage.getItem(K))}catch(e){}if(!s||!Array.isArray(s.order))s=JSON.parse(JSON.stringify(DEF));if(!MOB&&s.layout!==2){s.order=DEF.order.slice();s.size=Object.assign({},DEF.size);s.hide=Object.assign({},DEF.hide);s.layout=2}W.forEach(function(w){if(s.order.indexOf(w[0])<0)s.order.push(w[0])});s.size=s.size||{};s.hide=s.hide||{};if(!MOB)try{localStorage.setItem(K,JSON.stringify(s))}catch(e){}return s}
var C=ld();function sv(){try{localStorage.setItem(K,JSON.stringify(C))}catch(e){}apply()}
function by(id){for(var i=0;i<W.length;i++)if(W[i][0]===id)return W[i]}
function sz(id){var v=C.size[id]||by(id)[4];return MOB&&v<6?6:v}
function apply(){var css='',P='html body .content.v_overview:not(#mmZ):not(#mmY)>';C.order.forEach(function(id,i){var w=by(id);if(!w)return;var sel=w[1].indexOf('>')>0&&w[1].indexOf('.stat')<0&&w[1].indexOf('.middle')<0?w[1]:w[1];var s=P+sel;
css+=s+'{order:'+(i*2+2)+';grid-column:span '+sz(id)+'!important;'+(C.hide[id]?'display:none!important':'opacity:1!important;visibility:visible!important')+'}';
});

if(C.hide.debt===undefined||!C.hide.debt)css+=P+'.debtPanel{display:block!important}';
if(!C.hide.history)css+=P+'.history{display:block!important}';
css+=P+'.sectionTop{order:1;grid-column:1/-1!important}'+P+'.extSummary>*,'+P+'.debtPanel,'+P+'.history{animation:none!important;transform:none!important}';var st=D.getElementById('mmDashCss');if(!st){st=D.createElement('style');st.id='mmDashCss';D.head.appendChild(st)}st.textContent=css;
var h=D.documentElement;h.classList.toggle('mm-rm',!!C.rm);h.classList.remove('mm-fs-s','mm-fs-l');if(C.fs)h.classList.add('mm-fs-'+C.fs);h.classList.toggle('mm-ah',C.ah!==false);var bg='';try{bg=localStorage.getItem('mm-bg')||''}catch(x){}h.classList.toggle('mm-bg',!!bg);h.style.setProperty('--mm-bg',bg?'url('+bg+')':'none');h.style.setProperty('--mm-bgd',C.bgd==null?.35:C.bgd)}
function ensure(){var a=D.querySelector('aside nav');if(a&&!D.getElementById('mmSetBtn')){var b=D.createElement('button');b.id='mmSetBtn';b.type='button';b.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>Тохиргоо';b.onclick=function(){open('dash')};a.parentNode.insertBefore(b,a.nextSibling)}
var c=D.querySelector('.content');if(c){c.querySelectorAll(W.map(function(w){return w[1]}).join(',')).forEach(function(e){if(!e.dataset.w){W.forEach(function(w){if(e.matches(w[1]))e.dataset.w=w[0]})}})}}
function setTheme(){try{localStorage.setItem('mm-version','v3')}catch(x){}var h=D.documentElement;h.classList.remove('v2');h.classList.add('v3')}
var tab='dash';
function rowH(id,i){var w=by(id),off=!!C.hide[id],s=sz(id);return '<div class="rw'+(off?' off':'')+'" draggable="true" data-id="'+id+'"><span class="hd" title="Чирж байрлуулах">⋮⋮</span><div class="nm">'+w[2]+'<small>'+w[3]+'</small></div><div class="seg">'+(MOB?[[6,'Хагас'],[12,'Бүтэн']]:[[4,'Жижиг'],[6,'Дунд'],[12,'Том']]).map(function(o){return '<button data-sz="'+o[0]+'" class="'+(s==o[0]?'on':'')+'">'+o[1]+'</button>'}).join('')+'</div><button class="ar" data-mv="-1" title="Дээш">↑</button><button class="ar" data-mv="1" title="Доош">↓</button><button class="tg'+(off?'':' on')+'" data-tg title="Харуулах"></button></div>'}
function body(){if(tab==='dash')return '<h4>Миний самбар'+(MOB?' · Гар утас':' · Компьютер')+'</h4><p class="hint">'+(MOB?'Гар утасны самбар компьютерийнхээс тусдаа хадгалагдана. ':'Гар утсан дээр тусдаа самбар угсарч болно. ')+'Юу харуулах, ямар дарааллаар, ямар хэмжээтэй байхыг өөрөө сонгоно. Мөрийг чирж эсвэл ↑↓ товчоор байрлалыг солино.</p><div class="gt">Самбарт харагдах</div><div class="grp" id="mmL">'+C.order.map(rowH).join('')+'</div><button class="act" data-reset>Анхны байдалд нь буцаах</button>';
if(tab==='look'){var t='v3';return '<h4>Харагдах байдал</h4><p class="hint">MPFinance v3 загвар идэвхтэй. Өнгөний горим, текстээ өөртөө тохируулна уу.</p><div class="gt">Загвар</div><div class="th">'+[['v3','MPFinance v3','linear-gradient(90deg,#111 22%,#f4f4f5 22%)']].map(function(o){return '<button data-th="'+o[0]+'" class="'+(t===o[0]?'on':'')+'"><i style="background:'+o[2]+'"></i>'+o[1]+'</button>'}).join('')+'</div><div class="gt">Өнгөний горим</div><div class="grp"><div class="rw"><div class="nm">MPFinance v3</div><div class="seg"><button data-mode="light" class="'+(D.documentElement.classList.contains('mm-dark')?'':'on')+'">☀ Цайвар</button><button data-mode="dark" class="'+(D.documentElement.classList.contains('mm-dark')?'on':'')+'">☾ Харанхуй</button></div></div></div><div class="gt">Текст</div><div class="grp"><div class="rw"><div class="nm">Үсгийн хэмжээ</div><div class="seg">'+[['s','Жижиг'],['','Хэвийн'],['l','Том']].map(function(o){return '<button data-fs="'+o[0]+'" class="'+((C.fs||'')===o[0]?'on':'')+'">'+o[1]+'</button>'}).join('')+'</div></div><div class="rw"><div class="nm">Хөдөлгөөнийг багасгах<small>Анимейшнгүй, тайван харагдана</small></div><button class="tg'+(C.rm?' on':'')+'" data-rm></button></div></div><div class="gt">Цэс ба арын зураг</div><div class="grp"><div class="rw"><div class="nm">Зүүн цэсийг агшаах<small>Зөвхөн дүрс харагдаж, хулганаа ойртуулахад нэр нь гарч ирнэ</small></div><button class="tg'+(C.ah!==false?' on':'')+'" data-ah></button></div><div class="rw"><div class="nm">Арын зураг<small>Өөрийн хүссэн зургаа сонгоно уу</small></div><div class="bgp"><i style="background-image:var(--mm-bg)"></i><label>Зураг сонгох<input type="file" accept="image/*" data-bgf hidden></label>'+(D.documentElement.classList.contains('mm-bg')?'<button data-bgx>Арилгах</button>':'')+'</div></div><div class="rw"><div class="nm">Зургийн бүдгэрэлт</div><input type="range" min="0" max="0.8" step="0.05" value="'+(C.bgd==null?.35:C.bgd)+'" data-bgd></div></div>'}
return '<h4>Ерөнхий</h4><p class="hint">Аппын бусад чухал тохиргоо.</p><div class="grp"><div class="rw"><div class="nm">Цалингийн тохиргоо<small>Цагийн хөлс, цалингийн өдөр</small></div><button class="act" data-cl="aside .setting">Нээх</button></div><div class="rw"><div class="nm">Профайл ба нууц үг<small>Нэр, имэйл, нууц үг</small></div><button class="act" data-nv="profile">Нээх</button></div></div><div class="gt">Өгөгдөл</div><div class="grp"><div class="rw"><div class="nm">Нөөц хадгалах<small>Бүх өгөгдлөө файлаар татах</small></div><button class="act" data-bk="0">Хадгалах</button></div><div class="rw"><div class="nm">Нөөц сэргээх<small>Хадгалсан файлаас сэргээх</small></div><button class="act" data-bk="1">Сэргээх</button></div></div>'}
function draw(){var m=D.getElementById('mmSheet');if(!m)return;m.querySelector('.bd').innerHTML=body();m.querySelectorAll('.tb button').forEach(function(b){b.classList.toggle('on',b.dataset.t===tab)});var b=D.getElementById('mmSetBtn');if(b)b.classList.add('on')}
function close(){var m=D.getElementById('mmSheet');if(m)m.remove();var b=D.getElementById('mmSetBtn');if(b)b.classList.remove('on')}
function open(t){tab=t||tab;close();var m=D.createElement('div');m.id='mmSheet';m.innerHTML='<div class="sh" role="dialog" aria-label="Тохиргоо"><div class="tb"><h3>Тохиргоо</h3><button data-t="dash">Самбар</button><button data-t="look">Харагдах байдал</button><button data-t="gen">Ерөнхий</button></div><div class="bd"></div><button class="x" aria-label="Хаах">✕</button></div>';D.body.appendChild(m);draw();
m.addEventListener('click',function(e){var x=e.target;if(x===m||x.closest('.x'))return close();var b;
if(b=x.closest('[data-t]')){tab=b.dataset.t;return draw()}
var r=x.closest('.rw[data-id]'),id=r&&r.dataset.id;
if(b=x.closest('[data-sz]')){C.size[id]=+b.dataset.sz;sv();return draw()}
if(x.closest('[data-tg]')){if(C.hide[id])delete C.hide[id];else C.hide[id]=1;sv();return draw()}
if(b=x.closest('[data-mv]')){var i=C.order.indexOf(id),j=i+ +b.dataset.mv;if(j<0||j>=C.order.length)return;C.order.splice(i,1);C.order.splice(j,0,id);sv();return draw()}
if(x.closest('[data-reset]')){var fs=C.fs,rm=C.rm;C=JSON.parse(JSON.stringify(DEF));C.fs=fs;C.rm=rm;sv();return draw()}
if(b=x.closest('[data-th]')){setTheme();return draw()}
if(b=x.closest('[data-mode]')){try{localStorage.setItem('mm-mode',b.dataset.mode)}catch(e){}D.documentElement.classList.toggle('mm-dark',b.dataset.mode==='dark');setTheme();return draw()}
if(b=x.closest('[data-fs]')){C.fs=b.dataset.fs;sv();return draw()}
if(x.closest('[data-rm]')){C.rm=!C.rm;sv();return draw()}
if(x.closest('[data-ah]')){C.ah=C.ah===false;sv();return draw()}
if(x.closest('[data-bgx]')){try{localStorage.removeItem('mm-bg')}catch(e){}apply();return draw()}
if(b=x.closest('[data-cl]')){close();var t=D.querySelector(b.dataset.cl);if(t)t.click();return}
if(b=x.closest('[data-nv]')){close();var n=D.querySelector('[data-nav="'+b.dataset.nv+'"]');if(n)n.click();return}
if(b=x.closest('[data-bk]')){var bs=D.querySelectorAll('.offlineTools button');close();if(bs[+b.dataset.bk])bs[+b.dataset.bk].click()}});
var dg=null;m.addEventListener('dragstart',function(e){var r=e.target.closest('.rw[data-id]');if(!r)return;dg=r.dataset.id;r.classList.add('drag');e.dataTransfer.effectAllowed='move'});
m.addEventListener('dragover',function(e){if(!dg)return;var r=e.target.closest('.rw[data-id]');if(!r||r.dataset.id===dg)return;e.preventDefault();var i=C.order.indexOf(dg);C.order.splice(i,1);C.order.splice(C.order.indexOf(r.dataset.id)+(i>C.order.indexOf(r.dataset.id)?0:1),0,dg);var l=D.getElementById('mmL'),el=l.querySelector('[data-id="'+dg+'"]');l.insertBefore(el,C.order.indexOf(dg)+1<C.order.length?l.querySelector('[data-id="'+C.order[C.order.indexOf(dg)+1]+'"]'):null)});
m.addEventListener('dragend',function(){if(dg){dg=null;sv();draw()}})}
D.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
MQ.addEventListener&&MQ.addEventListener('change',function(){MOB=MQ.matches;K=MOB?'mm-dash-m':'mm-dash';DEF=defaults();C=ld();apply();draw()});
window.__mmDash={open:open,get:function(){return C}};
apply();ensure();setInterval(ensure,700);
var ahT;function ahOpen(){clearTimeout(ahT);D.documentElement.classList.add('mm-ah-open')}
function ahClose(d){var h=D.documentElement;clearTimeout(ahT);ahT=setTimeout(function(){h.classList.remove('mm-ah-open')},d||0)}
D.addEventListener('mousemove',function(ev){var h=D.documentElement;if(!h.classList.contains('mm-ah'))return;var a=D.querySelector('aside');if(!a)return;if(ev.clientX<=a.getBoundingClientRect().width+8)ahOpen();else if(h.classList.contains('mm-ah-open'))ahClose()});
D.addEventListener('mouseleave',function(){if(D.documentElement.classList.contains('mm-ah'))ahClose(0)});
D.addEventListener('focusin',function(ev){var t=ev.target;if(D.documentElement.classList.contains('mm-ah')&&t&&t.closest&&t.closest('aside'))ahOpen()});
D.addEventListener('focusout',function(ev){var t=ev.target;if(D.documentElement.classList.contains('mm-ah')&&t&&t.closest&&t.closest('aside'))ahClose(400)});
D.addEventListener('change',function(ev){var t=ev.target;if(t.matches&&t.matches('#mmSheet [data-bgf]')&&t.files[0]){var r=new FileReader();r.onload=function(){var im=new Image();im.onload=function(){var k=Math.min(1,1920/Math.max(im.width,im.height)),c=D.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);try{localStorage.setItem('mm-bg',c.toDataURL('image/jpeg',.82))}catch(e){alert('Зураг хэт том байна')}apply();draw()};im.src=r.result};r.readAsDataURL(t.files[0])}});
D.addEventListener('input',function(ev){var t=ev.target;if(t.matches&&t.matches('#mmSheet [data-bgd]')){C.bgd=+t.value;sv();apply()}});
})();
