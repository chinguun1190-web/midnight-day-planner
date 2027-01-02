/* User-requested menu actions. No writes happen on load. */
(function(){
  var LABELS={task:'Төлөвлөгөө',goal:'Зорилго',note:'Тэмдэглэл',savings:'Хадгаламж',savings_in:'Хадгаламжид хийх',savings_out:'Хадгаламжаас авах',receivable:'Авлага',receivable_payment:'Авлагын төлөлт',workday:'Ажилласан өдөр',trade:'Арилжааны тэмдэглэл',trade_goal:'Арилжааны зорилго',trade_note:'Арилжааны сургамж',couple_goal:'Хамтын зорилго',couple_date:'Болзоо',couple_note:'Хамтын мессеж'};
  function row(list,id){var r=(list||[]).find(function(x){return x.id===id});if(!r)throw Error('Бүртгэл олдсонгүй.');return r}
  function receipt(a,id){return {id:id,text:'✓ '+(a.operation==='delete'?'Устгалаа: ':'Нэмлээ: ')+(LABELS[a.type]||a.type)+(a.title?' · '+a.title:a.name?' · '+a.name:'')+(a.date?' · '+a.date:'')};}
  function resolve(a,ctx){
    if(a.type==='task'||a.type==='goal')return row(ctx.planner[a.type==='task'?'tasks':'goals'],a.id);
    if(a.type==='note')return {note:ctx.planner.notes[a.date],date:a.date};
    if(/^savings/.test(a.type))return row(ctx.savings,a.id);
    if(/^receivable/.test(a.type))return row(ctx.receivables,a.id);
    if(a.type==='trade'||a.type==='trade_goal')return row(ctx.trading[a.type==='trade'?'trades':'goals'],a.id);
    if(a.type==='trade_note')return {note:ctx.trading.lessons[a.date],date:a.date};
    if(a.type==='workday')return {date:a.date,worked:ctx.salary&&ctx.salary.days&&ctx.salary.days[a.date]};
    if(/^couple_/.test(a.type))return row(ctx.couple.entries,a.id);
    return row(ctx.financeRecords.filter(function(r){return r.type===a.type}),a.id);
  }
  function summary(r){return [r.title||r.name||r.symbol||r.creditor||r.type,r.date||r.day,r.amount==null?'':r.amount+' ₮',r.target==null?'':r.target,r.note].filter(Boolean).join(' · ').slice(0,500);}
  var api={labels:LABELS,resolve:resolve,summary:summary};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  function frame(id){var f=document.getElementById(id);if(!f||!f.contentWindow)throw Error('Цэс бэлэн болоогүй байна.');return f.contentWindow}
  function read(key,initial){var raw=localStorage.getItem(key);return raw?JSON.parse(raw):initial;}
  function put(key,before,next,event){var raw=localStorage.getItem(key);if(raw!==null&&JSON.stringify(JSON.parse(raw))!==JSON.stringify(before))throw Error('Өөр цонхонд өөрчлөгдсөн байна.');var after=JSON.stringify(next);localStorage.setItem(key,after);window.dispatchEvent(new Event(event));if(window.__mmRefresh)window.__mmRefresh();return function(){if(localStorage.getItem(key)!==after)throw Error('Дараа нь өөрчлөгдсөн тул буцаах боломжгүй.');localStorage.setItem(key,JSON.stringify(before));window.dispatchEvent(new Event(event));if(window.__mmRefresh)window.__mmRefresh();};}
  api.execute=async function(a,ctx){
    var del=a.operation==='delete',id=a.newId||crypto.randomUUID(),result=receipt(a,id),undo;
    if(del){var r=resolve(a,ctx);if((a.type==='note'||a.type==='trade_note')&&!r.note||a.type==='workday'&&!r.worked)throw Error('Бүртгэл олдсонгүй.');if(!window.confirm('Энэ бүртгэлийг устгах уу?\n'+(LABELS[a.type]||a.type)+' · '+summary(r)))return {cancelled:true,text:'Устгахыг цуцаллаа.'};}
    a=Object.assign({},a,{newId:id});
    if(['task','goal','note'].indexOf(a.type)>=0){undo=frame('fr_planner').__mmPlannerAction(a).undo;}
    else if(['trade','trade_goal','trade_note'].indexOf(a.type)>=0){undo=(await frame('fr_trading').__mmTradingAction(a)).undo;}
    else if(/^savings/.test(a.type)){
      var s=read('mm-savings',{goals:[]}),n=JSON.parse(JSON.stringify(s)),math=window.__mmSavings;
      if(a.type==='savings'){if(del){row(n.goals,a.id);n.goals=n.goals.filter(function(g){return g.id!==a.id});}else n.goals.push(math.goalFrom({name:a.name,target:a.target,due:a.dueDate},null,id,a.date));}
      else {if(del)throw Error('Мөнгөний хөдөлгөөнийг устгахгүй; буцааж авах үйлдэл ашиглана уу.');if(a.type==='savings_in'){if(typeof window.__mmCash!=='number')throw Error('Мөнгөний үлдэгдэл бэлэн болоогүй байна.');n=math.deposit(n,a.id,a.amount,window.__mmCash-math.held(n),a.date,id);}else n=math.withdraw(n,a.id,a.amount,a.date,id);}
      undo=put('mm-savings',s,n,'mm-savings-change');
    }else if(/^receivable/.test(a.type)){
      var s=read('mm-lend',{recv:[],terms:{}}),n=JSON.parse(JSON.stringify(s));
      if(a.type==='receivable'){if(del){row(n.recv,a.id);n.recv=n.recv.filter(function(r){return r.id!==a.id});}else n.recv.push({id:id,name:a.name,date:a.date,amount:a.amount,rate:a.rate||0,months:a.months||12,payday:a.payday||Number(a.date.slice(8)),note:a.note||'',payments:[]});}
      else{if(del)throw Error('Төлөлтийг тусад нь устгах боломжгүй.');var r=row(n.recv,a.id),paid=(r.payments||[]).reduce(function(v,p){return v+p.amount},0);if(a.amount>window.__mmLend.plan(r,paid,a.date).remaining)throw Error('Авлагын үлдэгдлээс их төлөлт байна.');r.payments=(r.payments||[]).concat({id:id,date:a.date,amount:a.amount});}
      undo=put('mm-lend',s,n,'mm-lend-change');
    }else if(a.type==='workday'){
      var s=read('mm-salary',{}),n=JSON.parse(JSON.stringify(s));if(!n.enabled)throw Error('Эхлээд сарын цалингийн горимыг идэвхжүүлнэ үү.');n.days=n.days||{};if(del)delete n.days[a.date];else{if(n.days[a.date])throw Error('Энэ өдөр өмнө нь бүртгэгдсэн.');n.days[a.date]=true;}undo=put('mm-salary',s,n,'mm-salary-change');
    }else if(/^couple_/.test(a.type)){
      if(!del&&!window.confirm('Хамтрагчид тань харагдах хамтын бүртгэл нэмэх үү?\n'+summary(a)))return {cancelled:true,text:'Хамтын бүртгэл нэмэхийг цуцаллаа.'};
      if(!window.__mmCoupleRecord)throw Error('Хосуудын цэс бэлэн болоогүй байна.');await window.__mmCoupleRecord(a);result.text+=' · Хосууд';
    }else if(del){
      var old=resolve(a,ctx);await window.__mmDeleteRecord(a.id);undo=async function(){var current=await window.__mmAiContext();if(current.financeRecords.some(function(r){return r.id===old.id}))throw Error('Бүртгэл аль хэдийн байна.');await window.__mmSaveRecord(old);};
    }else throw Error('Энэ үйлдэл дэмжигдээгүй байна.');
    result.undo=undo;return result;
  };
  window.__mmAiActions=api;
})();
