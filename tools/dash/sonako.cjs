(function () {
  function summary(records, month) {
    var income=0, expense=0, entries=0;
    (Array.isArray(records)?records:[]).forEach(function(r){
      if(!r || String(r.date||'').slice(0,7)!==month)return;
      var n=Number(r.amount); if(!Number.isFinite(n)||n<0)return;
      if(r.type==='income'||r.type==='payroll'){income+=n;entries++}
      if(r.type==='expense'){expense+=n;entries++}
    });
    return {income:income,expense:expense,balance:income-expense,entries:entries};
  }
  function reaction(text, s) {
    if(/идэж|амттай|хоолл/.test(text))return 7;
    if(/баяр|мундаг|сайн байна|баяр хүрг/.test(text))return 1;
    if(/санаа зов|эрсдэл|хэтэр|анхаар/.test(text))return 2;
    return s && s.entries && s.balance<0 ? 2 : 0;
  }
  function validThresholds(v){return Array.isArray(v)&&v.length===3&&v.every(function(n){return Number.isInteger(n)&&n>=0&&n<=100})&&v[0]<=v[1]&&v[1]<=v[2]}
  function unlocked(ratio,required){return ratio>=required}
  function foodPercent(fedAt,now){var fed=Date.parse(fedAt);if(!Number.isFinite(fed))return 50;return Math.round(Math.max(50,100-Math.max(0,now-fed)/86400000*50))}
  var api={summary:summary,reaction:reaction,validThresholds:validThresholds,unlocked:unlocked,foodPercent:foodPercent};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
  window.__mmSonakoMath=api;
})();
