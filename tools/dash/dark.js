(function(){
var D=document,H=D.documentElement;
function sync(){var dark=false;try{dark=localStorage.getItem('mm-mode')==='dark'}catch(e){}H.classList.toggle('mm-dark',dark);D.querySelectorAll('iframe').forEach(function(f){try{var h=f.contentDocument.documentElement;h.classList.toggle('mm-dark',dark);h.classList.toggle('v3',H.classList.contains('v3'))}catch(e){}})}
var css=__EMBEDDED_DARK_CSS__;
if(window.__EXT__)Object.keys(window.__EXT__).forEach(function(k){window.__EXT__[k]=window.__EXT__[k].replace('</body>','<style id="mm-dark-embedded">'+css+'</style></body>')});
sync();new MutationObserver(sync).observe(H,{attributes:true,attributeFilter:['class']});setInterval(sync,500);
D.addEventListener('click',function(e){var b=e.target.closest('[data-mode]');if(!b)return;try{localStorage.setItem('mm-mode',b.dataset.mode)}catch(x){}sync()});
})();
