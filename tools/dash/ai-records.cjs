/* Turns a record the AI was asked to add into the app's own record shape and saves it through the app's validated save. */
;(function(){
  var CATS=['Хоол','Унаа','Худалдан авалт','Төлбөр','Зугаа','Бусад','Өрийн төлөлт'];
  var NAMES={expense:'Зарлага',income:'Орлого',salary:'Цалингаас авсан',payroll:'Цалин авсан',meal:'Хоолны мөнгө',work:'Ажилласан өдөр',debt:'Өр, зээл'};
  function isDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
  function build(a,settings,id){
    var s=settings||{};
    if(!a||!NAMES[a.type])throw Error('Бүртгэлийн төрөл тодорхойгүй байна.');
    if(!isDate(a.date))throw Error('Огноо буруу байна.');
    var r={id:id,type:a.type,date:a.date,amount:Number(a.amount),note:typeof a.note==='string'?a.note.slice(0,500):'',quantity:1,rate:Number(s.rate)||0,unit:s.unit||'day',category:CATS[0],deduct:s.deduct!==false,mealPercent:s.mealPercent==null?70:Number(s.mealPercent),creditor:'',dueDate:a.date,receivedCash:false,payments:[]};
    if(a.type==='work'){
      r.quantity=Number(a.quantity);
      if(!(r.quantity>0))throw Error('Ажилласан хугацааг хэлнэ үү.');
      if(!(r.rate>0))throw Error('Эхлээд цалингийн үнэлгээгээ тохируулна уу.');
      r.amount=Math.round(r.quantity*r.rate);
    }
    if(a.type==='expense')r.category=CATS.indexOf(a.category)>=0?a.category:'Бусад';
    if(a.type==='debt'){
      r.creditor=typeof a.creditor==='string'?a.creditor.trim().slice(0,120):'';
      if(!r.creditor)throw Error('Хэнээс зээлснээ хэлнэ үү.');
      if(isDate(a.dueDate))r.dueDate=a.dueDate;
      r.receivedCash=a.receivedCash===true;
    }
    if(!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>1e12)throw Error('Мөнгөн дүнгээ хэлнэ үү.');
    return r;
  }
  function label(r){return NAMES[r.type]+' · '+r.amount.toLocaleString('en-US')+'₮'+(r.type==='expense'?' · '+r.category:r.type==='debt'?' · '+r.creditor:'')+' · '+r.date}
  var api={build:build,label:label};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
  var mine={};
  function settings(){try{var sd=JSON.parse(document.getElementById('offline-data').textContent),raw=localStorage.getItem('minii-mungu-offline-v1:'+sd.instance),list=(raw?JSON.parse(raw).records:sd.records)||[];return list.filter(function(x){return x.type==='settings'})[0]||{}}catch(e){return{}}}
  function uid(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
  /* Saves each record; returns [{ok,id,text}] so the chat can show what really happened. */
  api.add=async function(list){
    var out=[];
    for(var i=0;i<(list||[]).length;i++){
      try{
        if(!window.__mmSaveRecord)throw Error('Апп бэлэн болоогүй байна.');
        var a=JSON.parse(JSON.stringify(list[i]));
        if(a.operation==='delete'||!NAMES[a.type]){
          var action=await window.__mmAiActions.execute(a,await window.__mmAiContext());
          if(action.cancelled){out.push({ok:false,text:action.text});continue;}
          if(action.undo)mine[action.id]=action.undo;
          out.push({ok:true,id:action.undo?action.id:null,text:action.text});
        }else{
          var r=build(a,settings(),uid());await window.__mmSaveRecord(r);
          mine[r.id]=function(id){return async function(){await window.__mmDeleteRecord(id)}}(r.id);
          out.push({ok:true,id:r.id,text:'✓ Бүртгэлд нэмлээ: '+label(r)});
        }
      }catch(e){out.push({ok:false,text:'Бүртгэж чадсангүй: '+(e&&e.message||'алдаа гарлаа')})}
    }
    return out;
  };
  /* Only removes a record this add-on created in this session. */
  api.undo=async function(id){if(!mine[id])throw Error('Буцаах боломжгүй.');await mine[id]();delete mine[id]};
  window.__mmAiRecords=api;
})();
