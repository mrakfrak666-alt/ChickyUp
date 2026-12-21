/* ChickyUp theme v7: тема, сетка игр, чистые заголовки */
(function(){
var D=document,H=D.documentElement;
function lang(){try{return localStorage.getItem('chickyup_lang')||'ru'}catch(e){return 'ru'}}
function T(o){return o[lang()]||o.ru}
/* ---------- тема ---------- */
var KEY='chickyup_theme';
function getTh(){try{return localStorage.getItem(KEY)||'dark'}catch(e){return 'dark'}}
var SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>';
var MOON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>';
function applyTh(t,save){
  H.classList.toggle('lt',t==='light');
  if(save)try{localStorage.setItem(KEY,t)}catch(e){}
  var b=D.getElementById('gbth');if(b){b.innerHTML=t==='light'?MOON:SUN;b.setAttribute('aria-label',T({ru:'Тема',uk:'Тема',en:'Theme'}))}
  D.querySelectorAll('.gbtheme button').forEach(function(x){x.classList.toggle('on',x.dataset.th===t)});
  try{var w=window.Telegram&&Telegram.WebApp;var c=t==='light'?'#f2f2f6':'#0f0f13';w&&w.setHeaderColor&&w.setHeaderColor(c);w&&w.setBackgroundColor&&w.setBackgroundColor(c);w&&w.setBottomBarColor&&w.setBottomBarColor(c)}catch(e){}
  setTimeout(ink,60);
}
function themeUI(){
  var hd=D.querySelector('header');
  if(hd&&!D.getElementById('gbth')){var b=D.createElement('button');b.type='button';b.id='gbth';
    b.onclick=function(){applyTh(H.classList.contains('lt')?'dark':'light',1)};
    var pill=hd.querySelector('.bal');var anchor=pill&&pill.parentNode!==hd?pill.parentNode:pill;hd.insertBefore(b,anchor||null)}
  var lg=D.querySelector('#v-set .lg');
  if(lg&&!D.querySelector('.gbtheme')){var sg=lg.closest('.sg');var h=D.createElement('h3');h.className='gbth3';
    var box=D.createElement('div');box.className='sg';box.innerHTML='<div class="lg gbtheme" data-noi18n><button type="button" data-th="dark"></button><button type="button" data-th="light"></button></div>';
    sg.parentNode.insertBefore(h,sg.nextSibling);h.parentNode.insertBefore(box,h.nextSibling);
    box.querySelectorAll('button').forEach(function(x){x.onclick=function(){applyTh(x.dataset.th,1)}})}
  var h3=D.querySelector('.gbth3');if(h3)set(h3,T({ru:'Тема',uk:'Тема',en:'Theme'}));
  D.querySelectorAll('.gbtheme button').forEach(function(x){set(x,x.dataset.th==='light'?T({ru:'Светлая',uk:'Світла',en:'Light'}):T({ru:'Тёмная',uk:'Темна',en:'Dark'}));x.classList.toggle('on',x.dataset.th===getTh())});
}
function set(e,t){if(e&&e.textContent!==t)e.textContent=t}
/* ---------- главная: крупная игра + сетка ---------- */
var G={b1:[{ru:'Ракета',uk:'Ракета',en:'Rocket'},{ru:'Забери до взрыва',uk:'Забери до вибуху',en:'Cash out before it blows'}],
 b7:[{ru:'Апгрейд',uk:'Апгрейд',en:'Upgrade'},{ru:'Умножь ставку',uk:'Помнож ставку',en:'Multiply your bet'}],
 b5:[{ru:'Ice vs Fire',uk:'Ice vs Fire',en:'Ice vs Fire'},{ru:'Выбери сторону',uk:'Обери сторону',en:'Pick a side'}],
 b4:[{ru:'Зайчик',uk:'Зайчик',en:'Bunny'},{ru:'20 прыжков',uk:'20 стрибків',en:'20 jumps'}],
 b9:[{ru:'Гонка шариков',uk:'Перегони кульок',en:'Ball Race'},{ru:'До 30 шариков',uk:'До 30 кульок',en:'Up to 30 balls'}],
 b8:[{ru:'Битва кейсов',uk:'Битва кейсів',en:'Case Battle'},{ru:'Против игроков',uk:'Проти гравців',en:'Versus players'}],
 b6:[{ru:'Слоты НФТ',uk:'Слоти НФТ',en:'NFT Slots'},{ru:'Три в ряд',uk:'Три в ряд',en:'Three in a row'}],
 b10:[{ru:'Мины',uk:'Міни',en:'Mines'},{ru:'Поле 5×5',uk:'Поле 5×5',en:'5×5 field'}],
 b11:[{ru:'Дайсы',uk:'Дайси',en:'Dice'},{ru:'Больше или меньше',uk:'Більше чи менше',en:'Over or under'}],
 b2:[{ru:'Кейсы',uk:'Кейси',en:'Cases'},{ru:'Открой и забери NFT',uk:'Відкрий і забери NFT',en:'Open and win NFTs'}],
 b3:[{ru:'Бонусы',uk:'Бонуси',en:'Bonuses'},{ru:'Каждый день',uk:'Щодня',en:'Every day'}]};
function home(){
  var v=D.getElementById('v-games');if(!v)return;
  var q=function(c){return v.querySelector('.ban.'+c)};
  if(!v.querySelector('.gbgrid')&&q('b1')&&q('b7')){
    q('b1').classList.add('gbhero');
    var g1=D.createElement('div');g1.className='gbgrid';
    var g2=D.createElement('div');g2.className='gbgrid';
    q('b1').after(g1);
    ['b7','b5','b4','b9','b8','b6','b10','b11'].forEach(function(c){var e=q(c);if(e)g1.appendChild(e)});
    var pv=v.querySelector('.pv');if(pv)g1.after(pv);
    var sec=D.createElement('div');sec.className='sec gbsec';sec.innerHTML='<b></b>';
    (pv||g1).after(sec);sec.after(g2);
    ['b2','b3'].forEach(function(c){var e=q(c);if(e)g2.appendChild(e)});
  }
  set(v.querySelector('.gbsec b'),T({ru:'Кейсы и бонусы',uk:'Кейси й бонуси',en:'Cases & bonuses'}));
  Object.keys(G).forEach(function(c){var e=q(c);if(!e)return;var bt=e.querySelector('.bt');if(!bt)return;
    var s=bt.querySelector('.gbsub');var want=T(G[c][0]);
    var txt=bt.firstChild&&bt.firstChild.nodeType===3?bt.firstChild:null;
    if(!txt){txt=D.createTextNode('');bt.insertBefore(txt,bt.firstChild)}
    if(txt.nodeValue!==want)txt.nodeValue=want;
    bt.childNodes.forEach(function(n){if(n!==txt&&n!==s&&n.nodeType===3&&n.nodeValue.trim())n.nodeValue=''});
    if(!s){s=D.createElement('small');s.className='gbsub';bt.appendChild(s)}set(s,T(G[c][1]))});
}
/* ---------- кнопка пополнения с подписью ---------- */
function dep(){var b=D.getElementById('dpBtn');if(!b)return;var l=b.querySelector('.gbl');
  if(!l){b.textContent='';var p=D.createElement('span');p.textContent='+';p.style.cssText='font-size:18px;line-height:1';b.appendChild(p);l=D.createElement('span');l.className='gbl';b.appendChild(l)}
  set(l,T({ru:'Пополнить',uk:'Поповнити',en:'Top up'}))}
/* ---------- без эмодзи в заголовках ---------- */
var RE=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D]/gu;
function emo(){D.querySelectorAll('h2,.tag,.upbd,.zq-tag,.pvsub,.sec b,.ct').forEach(function(e){
  var w=D.createTreeWalker(e,NodeFilter.SHOW_TEXT,null),n;while(n=w.nextNode()){var t=n.nodeValue,r=t.replace(RE,'');if(r!==t)n.nodeValue=r.replace(/^\s+/,'')}})}
/* ---------- светлая тема: дочищаем жёстко заданные цвета ---------- */
var SCENE='.sky,.cstage,#bst,.rcwrap,.upc,.slm,.dcst,.ban,.pv,.hero,.zq-card,canvas,.ivb,.pf-gem,.pva';
function lum(c){var m=c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);if(!m)return null;return {l:(.2126*m[1]+.7152*m[2]+.0722*m[3])/255,a:m[4]===undefined?1:+m[4]}}
function ink(){
  var lt=H.classList.contains('lt');
  D.querySelectorAll('.lt-ink,.lt-surf').forEach(function(e){if(!lt)e.classList.remove('lt-ink','lt-surf')});
  if(!lt)return;
  var roots=[].slice.call(D.querySelectorAll('.view.on,header,#curm,#fxcf,#upk,.pf-sh,#dpSheet,#toast'));
  roots.forEach(function(r){r.querySelectorAll('*').forEach(function(e){
    if(e.closest(SCENE))return;var cs=getComputedStyle(e);if(cs.backgroundImage!=='none')return;
    var b=lum(cs.backgroundColor);if(b&&b.a>.3&&b.l<.3&&e.offsetWidth>24&&!/^(BUTTON)$/.test(e.tagName)||b&&b.a>.3&&b.l<.3&&e.tagName==='BUTTON'&&b.l>0.05)e.classList.add('lt-surf')})});
  roots.forEach(function(r){r.querySelectorAll('*').forEach(function(e){
    if(e.closest(SCENE))return;var has=false;for(var n=e.firstChild;n;n=n.nextSibling)if(n.nodeType===3&&n.nodeValue.trim()){has=true;break}
    if(!has)return;var c=lum(getComputedStyle(e).color);if(!c||c.l<.8)return;
    var p=e;while(p&&p!==D.body){var s=getComputedStyle(p);if(s.backgroundImage!=='none')return;var b=lum(s.backgroundColor);if(b&&b.a>.3){if(b.l<.55&&!p.classList.contains('lt-surf'))return;break}p=p.parentElement}
    e.classList.add('lt-ink')})});
}
/* ---------- запуск ---------- */
function all(){try{themeUI();home();dep();emo()}catch(e){}}
var t1;function soon(){clearTimeout(t1);t1=setTimeout(function(){all();ink()},80)}
function hook(n){var f=window[n];if(typeof f!=='function'||f.__gb)return;var g=function(){var r=f.apply(this,arguments);soon();setTimeout(ink,450);return r};g.__gb=1;window[n]=g}
applyTh(getTh(),0);
function init(){all();['tab','go','rate','inv'].forEach(hook);applyTh(getTh(),0);
  try{new MutationObserver(soon).observe(D.body,{childList:true,subtree:true})}catch(e){}}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',init);else init();
setTimeout(init,1200);setTimeout(all,3000);
})();
