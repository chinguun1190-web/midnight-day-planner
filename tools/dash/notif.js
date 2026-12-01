(function(){
  var W;try{W=window.top.Notification?window.top:window}catch(e){W=window}
  var N=W.Notification;if(!N)return;
  var SK='mm-notif';
  function st(){try{return JSON.parse(localStorage.getItem(SK))||{}}catch(e){return{}}}
  function put(s){localStorage.setItem(SK,JSON.stringify(s))}
  function pad(n){return(n<10?'0':'')+n}
  function today(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
  function tasks(){var out=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('my-personal-planner:')===0){try{var d=JSON.parse(localStorage.getItem(k));(d&&d.tasks||[]).forEach(function(t){out.push(t)})}catch(e){}}}return out}
  function show(id,title,body){var s=st();s.sent=s.sent||{};if(s.sent[id])return;s.sent[id]=1;put(s);try{new N(title,{body:body,tag:id})}catch(e){}}
  function tick(){
    var s=st();if(s.off||N.permission!=='granted')return;
    var td=today(),now=new Date(),nm=now.getHours()*60+now.getMinutes();
    var list=tasks().filter(function(t){return t&&t.date===td&&!t.done});
    if(list.length)show('day-'+td,'Өнөөдрийн төлөвлөгөө ('+list.length+')',list.slice(0,5).map(function(t){return(t.time?t.time+' ':'')+t.title}).join('\n'));
    list.forEach(function(t){if(!t.time)return;var p=t.time.split(':'),m=+p[0]*60+ +p[1],id=t.id||t.title;
      if(nm>=m-10&&nm<m)show('pre-'+td+id,'10 минутын дараа: '+t.title,t.time+' цагт эхэлнэ');
      if(nm>=m&&nm<m+5)show('now-'+td+id,'Одоо эхлэх: '+t.title,t.time+' цагийн ажил')});
    var sent=s.sent||{};Object.keys(sent).forEach(function(k){if(k.indexOf(td)<0)delete sent[k]});
  }
  function ask(){if(N.permission==='default'&&!st().off)N.requestPermission().then(tick);document.removeEventListener('click',ask,true)}
  document.addEventListener('click',ask,true);
  tick();setInterval(tick,30000);
})();
