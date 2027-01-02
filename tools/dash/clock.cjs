/* Display dates in Ulaanbaatar, independent of the device time-zone. Does not change system time. */
(function(){
  function parts(value){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ulaanbaatar',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(value||new Date()).reduce(function(a,p){a[p.type]=p.value;return a;},{});}
  function today(value){var p=parts(value);return p.year+'-'+p.month+'-'+p.day;}
  function time(value){var p=parts(value);return p.hour+':'+p.minute;}
  function minutes(value){var p=parts(value);return +p.hour*60+ +p.minute;}
  function display(value){return new Date(value).toLocaleString('mn-MN',{timeZone:'Asia/Ulaanbaatar'});}
  var api={today:today,time:time,minutes:minutes,display:display};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  window.__mmClock=api;
})();
