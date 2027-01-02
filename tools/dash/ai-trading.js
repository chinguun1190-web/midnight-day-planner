/* Journal only: never sends a trading order or bypasses the live-trade checklist. */
window.__mmTradingAction = async function (a) {
  if (!data || dirty || busy || document.querySelector('#modal').textContent) throw Error('Арилжааны нээлттэй засварыг эхлээд хадгалж эсвэл хаана уу.');
  const before = structuredClone(data), deleting = a.operation === 'delete';
  if (!await commit(n => {
    if (a.type === 'trade_note') {
      if (deleting) { if (!(a.date in n.lessons)) throw Error('Тэмдэглэл олдсонгүй.'); delete n.lessons[a.date]; }
      else n.lessons[a.date]=(n.lessons[a.date]?n.lessons[a.date]+'\n':'')+a.note;
      return;
    }
    const key = a.type === 'trade' ? 'trades' : 'goals';
    if (deleting) { if (!n[key].some(r=>r.id===a.id)) throw Error('Бүртгэл олдсонгүй.'); n[key]=n[key].filter(r=>r.id!==a.id); }
    else if (key === 'trades') {
      if (a.status!=='closed') throw Error('Нээлттэй арилжааны шалгах жагсаалтыг цэснээс бөглөнө үү.');
      n.trades.push({id:a.newId,date:a.date,symbol:a.symbol,side:a.side,status:'closed',pnl:Math.round(a.pnlUsd*100),bias:'neutral',plan:'',note:a.note||'',checks:[],images:[]});
    } else n.goals.push({id:a.newId,title:a.title,target:Math.round(a.target*100),start:a.date||today(),due:a.dueDate||''});
  })) throw Error('Арилжааны тэмдэглэл хадгалагдсангүй.');
  const after=JSON.stringify(data);
  return {undo:async function(){if(JSON.stringify(data)!==after)throw Error('Дараа нь өөрчлөгдсөн тул буцаах боломжгүй.');if(!await commit(n=>{n.trades=before.trades;n.goals=before.goals;n.lessons=before.lessons;}))throw Error('Буцааж чадсангүй.');}};
};
window.__mmTradingSnapshot = () => data ? {trades:data.trades.map(t=>({id:t.id,date:t.date,symbol:t.symbol,side:t.side,status:t.status,pnlUsd:t.pnl/100,note:t.note})),goals:structuredClone(data.goals),lessons:structuredClone(data.lessons)} : null;
