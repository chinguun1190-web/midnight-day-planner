;(function(){
var D=document,S=null,busy=false,tab='goal';
function q(s){return D.querySelector(s)}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function toast(t){var e=D.createElement('div');e.className='toast';e.textContent=t;D.body.appendChild(e);setTimeout(function(){e.remove()},4000)}
function call(a,i){if(busy)return Promise.reject();var api=parent.__mmCouple;if(!api){toast('Эхлээд нэвтэрнэ үү.');return Promise.reject()}busy=true;return api(a,i||{}).then(function(r){busy=false;if(r.error){toast(r.error);throw Error(r.error)}S=r.state;render();return S},function(){busy=false;toast('Холбогдож чадсангүй. Дахин оролдоно уу.');throw Error('network')})}
function button(a,t,id){return '<button class="btn" data-c="'+a+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+t+'</button>'}
function field(id,label,type){return '<label class="fl">'+label+'<input id="'+id+'" type="'+(type||'text')+'" '+(type==='number'?'min="0"':'')+'></label>'}
window.mmCoupleCard=function(){return '<small class="hint">'+(S?'Таны код: '+esc(S.code):'Кодоо Хосууд цэснээс авна уу.')+'</small>'+button('go','Хосууд цэс')};
function money(){var cs=D.querySelectorAll('.stat');for(var i=0;i<cs.length;i++){var l=cs[i].querySelector('.statLabel'),h=cs[i].querySelector('h2');if(l&&h&&/Мөнгөний үлдэгдэл|Нийт мөнгө/.test(l.textContent))return h.textContent.trim()}return '—'}
function render(){var p=q('#couplePane');if(!p)return;var h='<div class="pf"><div class="card"><div class="sr"><h3>Хосуудын цэс</h3>'+button('refresh','Шинэчлэх')+'</div>';
if(!S){p.innerHTML=h+'<p class="hint">Мэдээллийг уншиж байна…</p></div></div>';return}
h+='<p class="hint">Таны хувийн кодыг зөвхөн холбогдох хүнтэйгээ хуваалцаарай.</p><div class="cd" style="font-size:16px;word-break:break-all">'+esc(S.code)+'</div>'+button('copy','Код хуулах')+'</div>';
var l=S.link;
if(!l){h+='<div class="card"><h3>Холбогдох хүсэлт</h3>'+field('cpc','Хайртынхаа код')+button('invite','Хүсэлт илгээх')+'<p class="hint">Нөгөө хүн зөвшөөрсний дараа хамтын мэдээлэл харагдана. Өмнөх төхөөрөмжийн жишээ мэдээлэл өөрчлөгдөхгүй.</p></div>'}
else if(l.status==='pending'){h+='<div class="card"><h3>'+esc(l.partner)+'</h3><p class="hint">'+(l.incoming?'Танд холбогдох хүсэлт ирлээ. Зөвшөөрвөл хамтын зорилго, болзоо, мессежийг хоёр тал харна.':'Таны хүсэлтийг зөвшөөрөхийг хүлээж байна.')+'</p>'+(l.incoming?button('accept','Зөвшөөрөх',l.id):'')+button('close',l.incoming?'Татгалзах':'Хүсэлт цуцлах',l.id)+'</div>'}
else{
h+='<div class="card"><h3>Та & '+esc(l.partner)+'</h3><p class="hint">Холбогдсон ✓</p>'+button('close','Холбоос салгах',l.id)+'</div><div class="card"><h3>Хоёрын мөнгө</h3><div class="g2"><div>Миний түрийвч: <b>'+esc(money())+'</b></div><div>'+esc(l.partner)+': <b>'+esc(l.money||'Хуваалцаагүй')+'</b></div></div><small class="hint">Хамтрагчийн сүүлд хуваалцаж хадгалсан үлдэгдэл. Энэ нь мөнгө шилжүүлэхгүй, нийт үлдэгдэл өөрчлөхгүй.</small></div>';
h+='<div class="card"><div class="tabs">'+['goal','date','note'].map(function(k){return button('tab',k==='goal'?'Хамтын зорилго':k==='date'?'Болзооны зорилго':'Дэмжлэг, сэтгэл санаа',k)}).join('')+'</div>'+field('ct',tab==='goal'?'Зорилго':tab==='date'?'Болзоо':'Мессеж')+(tab!=='note'?field('ca',tab==='goal'?'Хэмжээ ₮':'Төсөв ₮','number')+field('cd','Огноо','date'):'')+(tab==='date'?field('cp','Газар'):'')+button('add',tab==='note'?'Илгээх':tab==='goal'?'Хамтын зорилго нэмэх':'Болзоо төлөвлөх');
(S.entries||[]).filter(function(e){return e.kind===tab}).forEach(function(e){h+='<div class="gi"><b>'+esc(e.title)+(e.done?' ✓':'')+'</b><small class="muted"> '+esc(e.day||'')+' '+esc(e.place||'')+'</small>'+(e.kind==='goal'?'<p>'+esc(e.saved)+' / '+esc(e.amount)+' ₮</p>'+button('save','Хуримтлуулах',e.id):e.kind==='date'?'<p>Төсөв: '+esc(e.amount)+' ₮</p>':'')+(e.kind!=='note'?button('toggle',e.done?'Буцаах':'Дууссан',e.id):'')+button('remove','Устгах',e.id)+'</div>'});
h+='</div>';
}
h+='<div class="card"><h3>Хувийн мэдээлэл хуваалцах</h3><label class="fl">Хайртдаа харагдах нэр<input id="cn" maxlength="40" value="'+esc(S.name)+'"></label><label class="ck"><input id="cs" type="checkbox" '+(S.share?'checked':'')+'> Миний мөнгөний үлдэгдлийг хуваалцах</label>'+button('profile','Тохиргоо хадгалах')+'<p class="hint">Анхнаасаа мөнгө нууц байна. Хуваалцахыг зөвшөөрч хадгалсан үед л хамтрагч харна. Бусад хувийн бүртгэл, арилжаа илгээгдэхгүй.</p></div></div>';p.innerHTML=h}
D.addEventListener('click',function(ev){var b=ev.target.closest('[data-c]');if(!b)return;var a=b.dataset.c,id=b.dataset.id;if(a==='go'){var n=q('nav button[data-nav="couple"]');if(n)n.click();return}var p=q('#couplePane');if(!p||!p.contains(b))return;function val(k){var e=q('#'+k);return e?e.value.trim():''}var input={};
if(a==='tab'){tab=id;render();return}
if(a==='copy'){navigator.clipboard.writeText(S.code).then(function(){toast('Код хуулагдлаа ✓')},function(){toast('Хуулах боломжгүй. Кодыг сонгож хуулна уу.')});return}
if(a==='refresh')a='get';
if(a==='invite')input={code:val('cpc')};
if(a==='profile')input={name:val('cn')||'Хайрт',share:q('#cs').checked,money:money()};
if(a==='add'){if(!val('ct'))return toast('Нэр эсвэл мессеж оруулна уу.');input={kind:tab,title:val('ct'),amount:Number(val('ca'))||0,day:val('cd'),place:val('cp')}}
if(['accept','close','toggle','save','remove'].indexOf(a)>-1)input={id:id};
if(a==='close'&&!confirm('Холбоог салгах уу? Хамтын мэдээлэлд хандах эрх зогсоно. Хувийн бүртгэл устахгүй.'))return;
if(a==='remove'&&!confirm('Энэ хамтын бүртгэлийг устгах уу?'))return;
if(a==='save'){var m=Number(prompt('Хуримтлуулах дүн (₮)','0'));if(!(m>0))return;input.amount=m}
call(a,input).catch(function(){})});
window.__mmCoupleSnapshot=async function(){try{var r=await parent.__mmCouple('get',{});if(r.error||!r.state)return null;return {entries:r.state.entries||[],connected:!!(r.state.link&&r.state.link.status==='active')};}catch(e){return null;}};
window.__mmCoupleRecord=async function(a){var kind=a.type.replace('couple_','');var input=a.operation==='delete'?{id:a.id}:{kind:kind,title:a.title,amount:a.amount||0,day:a.date||'',place:a.place||''};return call(a.operation==='delete'?'remove':'add',input);};
var active=false;
setInterval(function(){var p=q('#couplePane'),visible=!!(p&&p.offsetParent);if(visible&&!active){active=true;render();call('get').catch(function(){})}else if(!visible)active=false},400);
})();
