/* Миний мөнгө — UI translation layer (mn source → en/ko/ja/ru).
   Translates rendered text nodes and a few attributes in the main document and the
   same-origin planner/trading iframes. Keys are the original Mongolian strings. */
(function(){
var W=window,LS='mm-lang',LANGS=[['mn','Монгол','MN'],['en','English','EN'],['ko','한국어','KO'],['ja','日本語','JA'],['ru','Русский','RU']];
var LOC={mn:'mn-MN',en:'en-US',ko:'ko-KR',ja:'ja-JP',ru:'ru-RU'};
var DICT={};try{DICT=JSON.parse(document.getElementById('mm-i18n-dict').textContent)}catch(e){}
var EX=W.MM_I18N_EXTRA||{};Object.keys(EX).forEach(function(k){var r=EX[k];['en','ko','ja','ru'].forEach(function(l){if(r[l]!=null){(DICT[l]=DICT[l]||{})[k]=r[l]}})});
var L=(function(){try{var v=localStorage.getItem(LS);return LOC[v]?v:'mn'}catch(e){return 'mn'}})();
var CY=/[А-Яа-яЁёӨөҮү]/;
var SPLIT=/([0-9₮$%+−\-–—·•\/|:()\[\]{}×✓✎✕→←↩＋…<>=#№@&*_~^"«»\n\t]+|\s{2,})/;
var cache={};
function mon(n,style){try{return new Intl.DateTimeFormat(LOC[L],{month:style||'long'}).format(new Date(2024,n-1,15))}catch(e){return String(n)}}
function wd(name){var M=['Ням','Даваа','Мягмар','Лхагва','Пүрэв','Баасан','Бямба'];var i=M.indexOf(name);if(i<0)return null;return new Intl.DateTimeFormat(LOC[L],{weekday:'long'}).format(new Date(2024,0,7+i))}
function dfmt(y,m,d,opt){try{return new Intl.DateTimeFormat(LOC[L],opt).format(new Date(+y,+m-1,+(d||1)))}catch(e){return null}}
/* grammar-sensitive patterns, applied to the trimmed original text */
var PAT=[
 [/^(\d{4}) оны (\d{1,2})(?:-р)? сарын (\d{1,2})(?:,? (\S+))?$/,function(m){return dfmt(m[1],m[2],m[3],{year:'numeric',month:'long',day:'numeric',weekday:m[4]?'long':undefined})}],
 [/^(\S+),? (\d{4}) оны (\d{1,2})(?:-р)? сарын (\d{1,2})$/,function(m){return dfmt(m[2],m[3],m[4],{year:'numeric',month:'long',day:'numeric',weekday:'long'})}],
 [/^(\d{4}) оны (\d{1,2})(?:-р)? сар$/,function(m){return dfmt(m[1],m[2],1,{year:'numeric',month:'long'})}],
 [/^(\d{1,2})(?:-р)? сар (\d{4})$/,function(m){return dfmt(m[2],m[1],1,{year:'numeric',month:'long'})}],
 [/^(\d{1,2})-р сар$/,function(m){return mon(+m[1])}],
 [/^(\d{1,2})-р сарын (\d{1,2})$/,function(m){return dfmt(2024,m[1],m[2],{month:'long',day:'numeric'})}],
 [/^(\d{1,2})-р$/,function(m){return mon(+m[1],'short')}],
 [/^(Ням|Даваа|Мягмар|Лхагва|Пүрэв|Баасан|Бямба)$/,function(m){return wd(m[1])}],
 [/^Тавтай морил(?:, ([\s\S]+))?!$/,function(m){var w={en:'Welcome',ko:'환영합니다',ja:'ようこそ',ru:'Добро пожаловать'}[L];return m[1]?(L==='ja'?m[1]+'さん、'+w+'!':L==='ko'?m[1]+'님, '+w+'!':w+', '+m[1]+'!'):w+'!'}]
];
function lookup(core){var D=DICT[L];if(!D)return null;if(D[core]!=null)return D[core];return null}
function seg(p){if(!CY.test(p))return p;var m=p.match(/^([\s,.;!?']*)([\s\S]*?)([\s,.;!?']*)$/),v=lookup(m[2]);if(v==null&&m[3])v=lookup((m[2]+m[3]).trim());if(v==null){var w=null;for(var i=0;i<PAT.length;i++){var mm=m[2].match(PAT[i][0]);if(mm){w=PAT[i][1](mm);break}}if(w==null){miss(m[2]);return p}v=w}return m[1]+v+m[3]}
function miss(s){(W.mmI18nMiss=W.mmI18nMiss||{})[s]=1}
function tr(s){if(L==='mn'||!s||!CY.test(s))return s;var c=cache[L]||(cache[L]=new Map()),h=c.get(s);if(h!=null)return h;
 var m=s.match(/^(\s*)([\s\S]*?)(\s*)$/),core=m[2],v=lookup(core);
 if(v==null){for(var i=0;i<PAT.length;i++){var mm=core.match(PAT[i][0]);if(mm){v=PAT[i][1](mm);break}}}
 if(v==null){var parts=core.split(SPLIT);v=parts.map(seg).join('')}
 var out=m[1]+v+m[3];c.set(s,out);return out}
var TXT=new WeakMap(),ATT=new WeakMap(),ATTRS=['placeholder','title','aria-label','alt'];
function skip(el){if(!el)return true;var t=el.nodeName;if(t==='SCRIPT'||t==='STYLE'||t==='TEXTAREA'||t==='NOSCRIPT')return true;return !!(el.closest&&el.closest('[contenteditable=""],[contenteditable="true"],.notr'))}
function doText(n){var p=n.parentNode;if(!p||skip(p))return;var cur=n.nodeValue,r=TXT.get(n);
 if(r&&cur===r.t){}else{if(!CY.test(cur)&&!r)return;r={o:cur,t:cur};TXT.set(n,r)}
 if(p.nodeName==='OPTION'&&!p.hasAttribute('value'))p.setAttribute('value',r.o);
 var want=L==='mn'?r.o:tr(r.o);if(want!==cur){r.t=want;n.nodeValue=want}else r.t=cur}
function doAttr(el){var r=ATT.get(el);for(var i=0;i<ATTRS.length;i++){var a=ATTRS[i],cur=el.getAttribute(a);if(cur==null)continue;r=r||{};var x=r[a];if(!(x&&cur===x.t)){if(!CY.test(cur)&&!x)continue;x={o:cur,t:cur};r[a]=x}var want=L==='mn'?x.o:tr(x.o);if(want!==cur){x.t=want;el.setAttribute(a,want)}else x.t=cur}if(r)ATT.set(el,r);
 if(el.nodeName==='INPUT'&&/^(button|submit)$/.test(el.type)){var v=el.value,k=ATT.get(el)||{};var y=k.value;if(!(y&&v===y.t)){if(CY.test(v)||y){y={o:v,t:v};k.value=y}}if(y){var wv=L==='mn'?y.o:tr(y.o);if(wv!==v){y.t=wv;el.value=wv}ATT.set(el,k)}}}
function walk(root){if(!root)return;if(root.nodeType===3){doText(root);return}if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;if(root.nodeType===1){if(skip(root))return;doAttr(root)}
 var doc=root.ownerDocument||root,tw=doc.createTreeWalker(root,5,null),n;while(n=tw.nextNode()){if(n.nodeType===3)doText(n);else if(!skip(n))doAttr(n)}}
var docs=[];
function attach(doc){if(!doc||doc.__mmI18n)return;doc.__mmI18n=1;docs.push(doc);var q=new Set(),sch=false;
 function flush(){sch=false;var a=Array.from(q);q.clear();a.forEach(function(n){if(n.isConnected)walk(n)})}
 new (doc.defaultView||W).MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='characterData')q.add(m.target);else if(m.type==='attributes')q.add(m.target);else m.addedNodes.forEach(function(n){q.add(n)})});if(!sch){sch=true;Promise.resolve().then(flush)}}).observe(doc.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
 walk(doc.documentElement);var w=doc.defaultView;if(w&&w!==W)patchDialogs(w);if(doc!==document)setDocLang(doc)}
function patchDialogs(w){['alert','confirm','prompt'].forEach(function(k){var f=w[k];if(!f||f.__mm)return;var g=function(msg,def){return f.call(w,typeof msg==='string'?tr(msg):msg,def)};g.__mm=1;w[k]=g})}
function setDocLang(doc){doc.documentElement.lang=L==='mn'?'mn':L;var t=doc.querySelector('title');if(t)walk(t)}
function frames(){document.querySelectorAll('iframe').forEach(function(f){try{var d=f.contentDocument;if(d&&d.documentElement&&d.readyState!=='loading')attach(d)}catch(e){}})}
function set(l){if(!LOC[l]||l===L)return;L=l;try{localStorage.setItem(LS,l)}catch(e){}docs.forEach(function(d){if(d.documentElement){setDocLang(d);walk(d.documentElement)}});document.documentElement.lang=L==='mn'?'mn':L;
 document.dispatchEvent(new CustomEvent('mm-lang',{detail:L}))}
W.mmI18n={get lang(){return L},set:set,t:tr,langs:LANGS,locale:function(){return LOC[L]},orig:function(n){var r=TXT.get(n);return r?r.o:n.nodeValue}};
W.mmLocale=function(){return LOC[L]};
patchDialogs(W);document.documentElement.lang=L==='mn'?'mn':L;
if(document.documentElement)attach(document);
setInterval(frames,700);document.addEventListener('load',function(e){if(e.target&&e.target.nodeName==='IFRAME')frames()},true);
/* storage sync between tabs */
W.addEventListener('storage',function(e){if(e.key===LS&&e.newValue&&e.newValue!==L)set(e.newValue)});
})();
