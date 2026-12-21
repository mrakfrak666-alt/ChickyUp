/* ChickyUp theme v6: убираем эмодзи из заголовков и плашек */
(function(){
var RE=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\uFE0F\u200D]/gu;
var SEL='h2,.tag,.upbd,.zq-tag,.pvsub,.sec b,.uph h2,.rchd h2,.ct';
function clean(root){
  try{(root||document).querySelectorAll(SEL).forEach(function(e){
    var w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,null),n,ch=false;
    while(n=w.nextNode()){var t=n.nodeValue;if(RE.test(t)){RE.lastIndex=0;n.nodeValue=t.replace(RE,'').replace(/^\s+/,'')}RE.lastIndex=0}
  })}catch(e){}
}
function hook(n){var f=window[n];if(typeof f!=='function'||f.__gb)return;var g=function(){var r=f.apply(this,arguments);setTimeout(clean,30);setTimeout(clean,400);return r};g.__gb=1;window[n]=g}
function init(){clean();['tab','go','rate','inv'].forEach(hook);
  try{new MutationObserver(function(){clearTimeout(init.t);init.t=setTimeout(clean,60)}).observe(document.querySelector('main')||document.body,{childList:true,subtree:true})}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
setTimeout(init,1200);
})();
