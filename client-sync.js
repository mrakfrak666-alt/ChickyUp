/* fanUP: синхронизация сохранения с сервером. Вставляется сервером в начало <head> игры. */
(function(){
 var KEY='playup',tg=window.Telegram&&Telegram.WebApp,init=(tg&&tg.initData)||'';
 try{tg&&tg.ready&&tg.ready();tg&&tg.expand&&tg.expand()}catch(e){}
 var q=new URLSearchParams(location.search),dev=q.get('dev');
 function hdr(x){x=x||{};if(init)x['X-Init-Data']=init;else if(dev)x['X-Dev-User']=dev;return x}
 window.iniA=function(n){return ' data-ini="'+String(n==null?'':n).replace(/[&"<>]/g,function(x){return{'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[x]})+'"'};
 window.FANUP_SERVER={ok:false,banned:false,hdr:hdr,arev:0};
 var st=Storage.prototype.setItem,t=null,last=null;FANUP_SERVER.raw=function(k,v){st.call(localStorage,k,v)};
 /* 1. Перед стартом игры синхронно забираем сохранение с сервера */
 try{var r=new XMLHttpRequest();r.open('GET','/api/state',false);var h=hdr();for(var k in h)r.setRequestHeader(k,h[k]);r.send(null);
  if(r.status==200){var d=JSON.parse(r.responseText);FANUP_SERVER.ok=true;FANUP_SERVER.arev=+d.arev||0;
   if(d.banned){FANUP_SERVER.banned=true}
   if(d.state)localStorage.setItem(KEY,JSON.stringify(d.state));
   else{/* новый игрок на сервере: его локальное сохранение (если есть) уйдёт на сервер первым же save */}
  }else if(r.status==403){FANUP_SERVER.banned=true}}catch(e){}
 /* 2. Любое сохранение игры уходит на сервер (с задержкой, чтобы не спамить) */

 function push(keep){if(last===null||!FANUP_SERVER.ok||FANUP_SERVER.banned)return;var body=last;last=null;
  try{fetch('/api/state',{method:'PUT',headers:hdr({'Content-Type':'application/json'}),body:body,keepalive:!!keep}).then(function(x){if(x.status==403)FANUP_SERVER.banned=true;else if(x.status==409)x.json().then(function(d){/* админ изменил сохранение: берём серверное и перезагружаем */st.call(localStorage,KEY,JSON.stringify(d.state));location.reload()})}).catch(function(){last=last||body})}catch(e){}}
 Storage.prototype.setItem=function(k,v){st.apply(this,arguments);if(k===KEY&&this===window.localStorage){last=JSON.stringify({state:JSON.parse(v),arev:FANUP_SERVER.arev});clearTimeout(t);t=setTimeout(push,700)}};
 addEventListener('pagehide',function(){clearTimeout(t);push(true)});
 document.addEventListener('visibilitychange',function(){if(document.hidden){clearTimeout(t);push(true)}});
 setInterval(function(){push(false)},15000);
 /* раз в минуту смотрим, не менял ли админ сохранение (если у игрока нет несохранённого) */
 setInterval(function(){if(!FANUP_SERVER.ok||FANUP_SERVER.banned||last!==null)return;fetch('/api/rev',{headers:hdr()}).then(function(x){if(x.status==403){FANUP_SERVER.banned=true;return}return x.json()}).then(function(d){if(d&&d.arev>FANUP_SERVER.arev){fetch('/api/state',{headers:hdr()}).then(function(x){return x.json()}).then(function(s){if(s.state&&last===null){st.call(localStorage,KEY,JSON.stringify(s.state));location.reload()}})}}).catch(function(){})},60000);
 /* 3. Первый заход нового игрока: отправим то, что есть */
 setTimeout(function(){if(FANUP_SERVER.ok&&!FANUP_SERVER.banned){var l=localStorage.getItem(KEY);if(l&&last===null){try{last=JSON.stringify({state:JSON.parse(l),arev:FANUP_SERVER.arev});push(false)}catch(e){}}}},2500);
 /* 4. Игровые действия идут через сервер: он сам списывает ставку, выбирает результат и возвращает настоящее состояние */
 var qq=Promise.resolve();
 function applyState(st){if(!st||!window.S)return;Object.keys(st).forEach(function(k){window.S[k]=st[k]});try{window.save()}catch(e){}try{var v=document.getElementById('v-inv');if(v&&v.classList.contains('on')&&window.inv)window.inv()}catch(e){}}
 var seq=0;
 FANUP_SERVER.apply=applyState;
 FANUP_SERVER.act=function(body,opt){
  var defer=opt&&opt.defer;
  var run=function(){return fetch('/api/act',{method:'POST',headers:hdr({'Content-Type':'application/json'}),body:JSON.stringify(body)}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{s:r.status,j:j}})}).then(function(x){
   if(x.s==403){FANUP_SERVER.banned=true;throw new Error('Доступ закрыт')}
   var my=++seq;
   if(x.j&&x.j.state&&!(defer&&x.s==200))applyState(x.j.state);
   if(x.s!=200)throw new Error((x.j&&x.j.error)||'Ошибка сервера, попробуй ещё раз');
   /* defer: результат известен сразу, а баланс на экране обновляем, когда доиграет анимация (commit) */
   if(defer)x.j.commit=function(){if(my===seq)applyState(x.j.state)};
   return x.j})};
  qq=qq.then(run,run);return qq};

 /* метка тест-режима */
 setInterval(function(){var on=!!(window.S&&S.test),d=document.getElementById('fanup-test');if(on&&!d){d=document.createElement('div');d.id='fanup-test';d.textContent='ТЕСТ · баланс не настоящий';d.style.cssText='position:fixed;left:50%;top:4px;transform:translateX(-50%);z-index:100001;background:#c24560;color:#fff;font:800 11px system-ui;padding:3px 10px;border-radius:9px;pointer-events:none;white-space:nowrap';document.body.appendChild(d)}else if(!on&&d)d.remove()},1000);

 /* бан */
 setInterval(function(){if(FANUP_SERVER.banned&&!document.getElementById('fanup-ban')){var d=document.createElement('div');d.id='fanup-ban';d.style.cssText='position:fixed;inset:0;z-index:99999;background:#0b0b1f;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font:600 18px system-ui;padding:30px';d.textContent='Доступ к игре закрыт';document.body.appendChild(d)}},1000);
})();

/* ===== Пополнение TON ===== */
(function(){
 function init(){
  if(!window.FANUP_SERVER||!FANUP_SERVER.ok||FANUP_SERVER.banned)return;
  var bal=document.querySelector('header .bal');if(!bal||document.getElementById('dpBtn'))return;
  var tg=window.Telegram&&Telegram.WebApp;
  var w=document.createElement('div');w.style.cssText='display:flex;gap:8px;align-items:center';
  bal.parentNode.insertBefore(w,bal);w.appendChild(bal);
  var b=document.createElement('button');b.id='dpBtn';b.type='button';b.textContent='+';b.setAttribute('aria-label','Пополнить');
  b.style.cssText='width:38px;height:38px;flex:none;border-radius:50%;border:0;font:800 24px/1 system-ui;color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);box-shadow:0 4px 14px rgba(255,157,61,.4);cursor:pointer;padding:0';
  w.appendChild(b);b.onclick=function(){open(1)};
  try{if(sessionStorage.getItem('fanup_dep')){sessionStorage.removeItem('fanup_dep');note('Пополнение получено')}}catch(e){}
 }
 function note(t){var d=document.createElement('div');d.textContent=t;d.style.cssText='position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:100000;background:#1fbf75;color:#fff;font:700 15px system-ui;padding:10px 18px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.4)';document.body.appendChild(d);setTimeout(function(){d.remove()},4000)}
 function el(t,css,txt){var e=document.createElement(t);if(css)e.style.cssText=css;if(txt!=null)e.textContent=txt;return e}
 function copy(txt,btn){var ok=function(){var o=btn.textContent;btn.textContent='Скопировано';setTimeout(function(){btn.textContent=o},1200)};try{navigator.clipboard.writeText(txt).then(ok,function(){fb()})}catch(e){fb()}function fb(){var t=el('textarea','position:fixed;opacity:0');t.value=txt;document.body.appendChild(t);t.select();try{document.execCommand('copy');ok()}catch(e){}t.remove()}}
 function link(u){var tg=window.Telegram&&Telegram.WebApp;try{if(tg&&tg.openTelegramLink&&/^https:\/\/t\.me\//.test(u)){tg.openTelegramLink(u);return}}catch(e){}try{if(tg&&tg.openLink&&/^https/.test(u)){tg.openLink(u);return}}catch(e){}if(!window.open(u,'_blank'))location.href=u}
 var poll=null;
 function open(t){window.__dpTab=t||1;
  Promise.all([fetch('/api/deposit/info',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}),fetch('/api/pay/info',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.ok?r.json():{err:'ошибка '+r.status}}).catch(function(){return {err:'нет связи'}})]).then(function(a){var i=a[0];if(!i.address)throw 0;i.pay=a[1];draw(i)}).catch(function(){note('Не удалось открыть пополнение')});
 }
 function draw(i){
  var AC='#ffcc00',BG2='#2a2a2f',BG3='#1f1f23';
  var IC={
   gram:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#3d8bff"/><path d="M7 8.2h10L12 18z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 8.2V18" stroke="#fff" stroke-width="1.6"/></svg>',
   crypto:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#17b3e6"/><rect x="6.5" y="8" width="11" height="8.5" rx="2.4" fill="#fff"/><circle cx="9.8" cy="12" r="1.2" fill="#17b3e6"/><circle cx="14.2" cy="12" r="1.2" fill="#17b3e6"/><path d="M12 8V6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="5.6" r="1" fill="#fff"/></svg>',
   rocket:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#2f8cff"/><path d="M12 5c2.6 1.8 3.6 5 3 8.5l-1.3 1.3h-3.4L9 13.5C8.4 10 9.4 6.8 12 5z" fill="#fff"/><circle cx="12" cy="10.2" r="1.3" fill="#2f8cff"/><path d="M9.3 14l-2 2.3 2.4-.4M14.7 14l2 2.3-2.4-.4" fill="#fff"/></svg>',
   wallet:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#2b9af3"/><rect x="6" y="8" width="12" height="9" rx="2.2" fill="#fff"/><rect x="13.5" y="11" width="4.5" height="3" rx="1.2" fill="#2b9af3"/></svg>',
   stars:'<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="#ffc933" stroke="#f0a500" stroke-width="1" stroke-linejoin="round"/></svg>',
   wd:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#7b7b8a"/><path d="M8.5 15.5l7-7M9.5 8.5h6v6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
   pen:'<svg viewBox="0 0 24 24"><path d="M4 20l1-4.5L16.5 4a1.8 1.8 0 012.5 0l1 1a1.8 1.8 0 010 2.5L8.5 19z" fill="#b9b3ff"/></svg>'};
  function ico(k,n){var e=el('span','display:inline-flex;flex:none;width:'+n+'px;height:'+n+'px');e.innerHTML=IC[k]||IC.crypto;return e}
  if(!document.getElementById('dpCss')){var st0=document.createElement('style');st0.id='dpCss';st0.textContent='@keyframes dpFade{from{opacity:0}to{opacity:1}}#dpSheet input::-webkit-outer-spin-button,#dpSheet input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}#dpSheet input{-moz-appearance:textfield}#dpSheet button{transition:transform .12s,opacity .2s,background .2s}#dpSheet button:active{transform:scale(.97)}#dpSheet .dpch.on{background:'+AC+'!important;color:#141000!important}';document.head.appendChild(st0)}
  var ov=el('div','position:fixed;inset:0;z-index:99990;background:#141416;animation:dpFade .2s;overflow:auto;-webkit-overflow-scrolling:touch');ov.id='dpOv';
  var c=el('div','max-width:460px;margin:0 auto;min-height:100%;color:#fff;font:500 15px system-ui;box-sizing:border-box;padding:calc(12px + env(safe-area-inset-top,0px)) 14px calc(24px + env(safe-area-inset-bottom,0px))');c.id='dpSheet';
  ov.appendChild(c);
  function close(){clearInterval(poll);ov.remove()}
  /* шапка */
  var hd=el('div','display:flex;align-items:center;gap:10px;margin-bottom:12px');
  var bk=el('button','display:flex;align-items:center;gap:6px;border:0;border-radius:20px;padding:9px 16px 9px 12px;background:'+BG2+';color:#fff;font:600 15px system-ui;cursor:pointer','‹ Назад');bk.onclick=close;hd.appendChild(bk);
  hd.appendChild(el('div','flex:1;text-align:center;font-weight:800;font-size:18px;margin-right:78px','Пополнение'));c.appendChild(hd);
  var bl=el('div','display:flex;align-items:center;justify-content:space-between;padding:6px 4px 14px;border-bottom:1px solid rgba(255,255,255,.08);margin-bottom:14px');
  var bi=el('div','');bi.appendChild(el('div','color:#9a9aa6;font-size:13px','Ваш баланс'));var bv=el('div','font:800 28px system-ui;margin-top:2px;display:flex;align-items:center;gap:8px');bv.appendChild(ico('gram',26));bv.appendChild(el('span','',(((window.S&&S.b)||0)/100).toFixed(2).replace('.',',')));bi.appendChild(bv);bl.appendChild(bi);c.appendChild(bl);
  /* баланс вверху: на выводе показываем в выбранной валюте */
  i.showBal=function(txt){var t=bv.lastChild;t.setAttribute('data-noi18n','');bv.firstChild.style.display=txt?'none':'';t.textContent=txt||(((window.S&&S.b)||0)/100).toFixed(2).replace('.',',')};
  /* вкладки */
  var PY=i.pay&&i.pay.providers&&i.pay.providers.length&&i.pay.usd>0?i.pay:null;
  var cprov=PY?PY.providers.filter(function(p){return p.id!=='stars'}):[],sprov=PY?PY.providers.filter(function(p){return p.id==='stars'}):[];
  var TABS=[['gram','gram','Gram']];if(cprov.length)TABS.push(['crypto','crypto','Крипто-боты']);if(sprov.length)TABS.push(['stars','stars','Звёзды']);TABS.push(['wd','wd','Вывод']);
  var tabs=el('div','display:grid;grid-template-columns:repeat('+TABS.length+',1fr);gap:4px;background:'+BG3+';border-radius:22px;padding:6px;margin-bottom:14px'),tbs={},panes={};
  TABS.forEach(function(t){var b=el('button','border:0;border-radius:18px;padding:11px 2px 9px;background:none;color:#b4b4c0;font:600 13px system-ui;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px');b.appendChild(ico(t[1],28));b.appendChild(el('span','',t[2]));b.onclick=function(){sel(t[0])};tabs.appendChild(b);tbs[t[0]]=b;panes[t[0]]=el('div',t[0]==='gram'?'':'display:none')});
  c.appendChild(tabs);TABS.forEach(function(t){c.appendChild(panes[t[0]])});
  var st=el('div','margin-top:12px;color:#9a9aa6;text-align:center;font-size:14px;min-height:18px');c.appendChild(st);
  function sel(k){TABS.forEach(function(t){var a=t[0]===k;panes[t[0]].style.display=a?'block':'none';tbs[t[0]].style.background=a?AC:'none';tbs[t[0]].style.color=a?'#141000':'#b4b4c0'});if(k==='wd'&&!panes.wd.dataset.b){panes.wd.dataset.b=1;buildWd(panes.wd,i)}if(k!=='wd')i.showBal('');else if(panes.wd._top)panes.wd._top();st.textContent=''}
  function lbl(t){return el('div','color:#b4b4c0;font-size:14px;margin:4px 2px 8px',t)}
  function primary(t){return el('button','width:100%;padding:16px;border-radius:16px;border:0;font:700 17px system-ui;color:#fff;background:'+AC+';cursor:pointer;margin:14px 0 10px',t)}
  /* ---- Gram (TON) ---- */
  var g=panes.gram;
  var card=el('div','background:'+BG3+';border:1px solid rgba(255,255,255,.07);border-radius:18px;padding:14px 16px;margin-bottom:10px');
  card.appendChild(el('div','color:#9a9aa6;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px','Сумма'));
  var ir=el('div','display:flex;align-items:baseline;gap:8px'),inp=el('input','flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:800 34px system-ui;padding:0');inp.type='number';inp.inputMode='decimal';inp.step='any';inp.min=i.min;inp.value='1';ir.appendChild(inp);ir.appendChild(el('div','font:800 18px system-ui;color:#6fb1fc','TON'));card.appendChild(ir);
  var get=el('div','margin-top:6px;font-weight:700;font-size:15px;color:#ffd23d');card.appendChild(get);g.appendChild(card);
  g.appendChild(el('div','color:#9a9aa6;font-size:13px;margin:0 2px 10px','1 TON = '+i.rate+' Gram · минимум '+i.min+' TON'));
  var chs=el('div','display:grid;grid-template-columns:repeat(4,1fr);gap:8px'),chb=[];
  [0.5,1,5,10].forEach(function(v){var q=el('button','padding:12px 0;border-radius:12px;border:0;background:'+BG2+';color:#fff;font:700 15px system-ui;cursor:pointer',String(v));q.className='dpch';q.onclick=function(){inp.value=v;upd()};chs.appendChild(q);chb.push([q,v])});g.appendChild(chs);
  var pay=primary('Оплатить в Tonkeeper');g.appendChild(pay);
  function nano(){var v=parseFloat(String(inp.value).replace(',','.'));return isFinite(v)&&v>0?Math.round(v*1e9):0}
  function ok(){var n=nano();return n>=Math.round(i.min*1e9)}
  function upd(){var n=nano();get.textContent=ok()?('≈ '+(n/1e9*i.rate).toFixed(2).replace('.',',')+' Gram на баланс'):'Минимум — '+i.min+' TON';get.style.color=ok()?'#ffd23d':'#ff9d9d';pay.style.opacity=ok()?1:.45;chb.forEach(function(p){p[0].classList.toggle('on',parseFloat(String(inp.value).replace(',','.'))===p[1])})}
  inp.oninput=upd;upd();
  function url(s){return s+'transfer/'+i.address+'?amount='+nano()+'&text='+encodeURIComponent(i.comment)}
  pay.onclick=function(){if(!ok())return;link(url('https://app.tonkeeper.com/'));wait()};
  var man=el('div','');
  var mh=el('button','width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;background:'+BG3+';border:1px solid rgba(132,112,222,.55);border-radius:16px;color:#fff;font:700 15px system-ui;padding:13px 14px;cursor:pointer','');
  var ml=el('span','display:flex;align-items:center;gap:10px');ml.appendChild(ico('pen',22));ml.appendChild(el('span','','Перевести вручную'));mh.appendChild(ml);var ar=el('span','transition:transform .2s;color:#ffcc00;font-size:16px','▾');mh.appendChild(ar);man.appendChild(mh);
  var mb=el('div','display:none;padding-top:10px');man.appendChild(mb);
  mh.onclick=function(){var o=mb.style.display!=='none';if(!o&&!poll)wait();mb.style.display=o?'none':'block';ar.style.transform=o?'':'rotate(180deg)'};
  function field(l,val){var f=el('div','margin-bottom:8px;background:'+BG3+';border:1px solid rgba(255,255,255,.07);border-radius:14px;padding:10px 12px');f.appendChild(el('div','color:#9a9aa6;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px',l));var r=el('div','display:flex;gap:10px;align-items:center');r.appendChild(el('div','flex:1;min-width:0;word-break:break-all;font:600 13px/1.35 ui-monospace,monospace',val));var k=el('button','border:0;border-radius:10px;padding:9px 12px;background:#3b3b44;color:#fff;font:700 13px system-ui;cursor:pointer;flex:none','Копировать');k.onclick=function(){copy(val,k)};r.appendChild(k);f.appendChild(r);mb.appendChild(f)}
  field('Адрес',i.address);field('Комментарий',i.comment);
  mb.appendChild(el('div','color:#ffb3b3;background:rgba(255,93,108,.1);border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.4','Комментарий обязателен: по нему мы понимаем, кому зачислить монеты. Без него платёж не засчитается автоматически.'));
  g.appendChild(man);
  /* ---- оплата через сервисы (крипто-боты / звёзды) ---- */
  function buildPay(pane,provs,stars){
   var cur=provs[0];
   if(!stars){pane.appendChild(lbl('Оплатить через'));var pr0=el('div','display:grid;grid-template-columns:repeat('+Math.min(provs.length,2)+',1fr);gap:8px;margin-bottom:10px'),pcs=[];
    provs.forEach(function(p){var b=el('button','display:flex;align-items:center;gap:10px;padding:14px;border-radius:14px;border:1px solid transparent;background:'+BG2+';color:#fff;font:700 15px system-ui;cursor:pointer','');b.appendChild(ico(p.id==='cryptobot'?'crypto':p.id,26));b.appendChild(el('span','',p.name));b.onclick=function(){cur=p;pcs.forEach(function(q){q[0].style.borderColor=q[1]===cur?AC:'transparent';q[0].style.background=q[1]===cur?'#2a2614':BG2})};pcs.push([b,p]);pr0.appendChild(b)});
    pcs[0][0].style.borderColor=AC;pcs[0][0].style.background='#252238';pane.appendChild(pr0)}
   pane.appendChild(lbl('Сумма (минимум '+(PY.min/100)+' Gram)'));
   var iw=el('div','display:flex;align-items:center;gap:8px;background:'+BG2+';border-radius:14px;padding:4px 16px;border:1px solid rgba(255,255,255,.06)'),pin=el('input','flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:700 20px system-ui;padding:14px 0');pin.type='number';pin.inputMode='decimal';pin.step='any';pin.placeholder='Введите сумму…';iw.appendChild(pin);iw.appendChild(ico('gram',24));pane.appendChild(iw);
   var pq=el('div','margin:8px 2px 0;font-weight:700;font-size:14px;color:#a79cf0;min-height:18px');pane.appendChild(pq);
   var pch=el('div','display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px');
   [1,10,100].forEach(function(v){var q=el('button','padding:13px 0;border-radius:12px;border:0;background:'+BG2+';color:#fff;font:700 14px system-ui;cursor:pointer','+'+v+' Gram');q.onclick=function(){var cur0=parseFloat(String(pin.value).replace(',','.'));pin.value=String(Math.round(((isFinite(cur0)?cur0:0)+v)*100)/100);pupd()};pch.appendChild(q)});pane.appendChild(pch);
   var go=primary(stars?'Пополнить звёздами':'Пополнить');pane.appendChild(go);
   function pcoins(){var v=parseFloat(String(pin.value).replace(',','.'));return isFinite(v)?Math.round(v*100):0}
   function pusd(c){return Math.max(0.01,Math.ceil(c/100*PY.usd*100-1e-9)/100)}
   function good(){var c=pcoins();return c>=PY.min&&c<=PY.max}
   function pupd(){var c=pcoins(),u=pusd(c);if(!c)pq.textContent='';else if(good())pq.textContent=stars&&PY.starsUsd?'К оплате ≈ '+Math.ceil(u/PY.starsUsd)+' звёзд (≈ $'+u.toFixed(2)+')':'К оплате ≈ $'+u.toFixed(2);else pq.textContent=c<PY.min?'Минимум — '+(PY.min/100)+' Gram':'Максимум — '+(PY.max/100)+' Gram';pq.style.color=!c||good()?'#a79cf0':'#ff9d9d';go.style.opacity=good()?1:.45}
   pin.oninput=pupd;pupd();
   go.onclick=function(){var c=pcoins(),p=cur;if(!good()||go.dataset.busy)return;go.dataset.busy=1;go.style.opacity=.6;st.style.color='#9a9aa6';st.textContent='Создаём счёт…';
    fetch('/api/pay/create',{method:'POST',headers:FANUP_SERVER.hdr({'Content-Type':'application/json'}),body:JSON.stringify({provider:p.id,coins:c})}).then(function(r){return r.json().then(function(j){return{s:r.status,j:j}})}).then(function(x){delete go.dataset.busy;pupd();
     if(x.s!==200||!x.j.url){st.style.color='#ff9d9d';st.textContent=(x.j&&x.j.error)||'Не удалось создать счёт';return}
     st.style.color='#9a9aa6';var tg=window.Telegram&&Telegram.WebApp;
     if(p.id==='stars'&&tg&&tg.openInvoice){try{tg.openInvoice(x.j.url,function(s){if(s==='paid')wait(1);else{st.textContent=s==='cancelled'?'Оплата отменена':'Оплата не прошла'}});wait(1);return}catch(e){}}
     link(x.j.url);wait(1)}).catch(function(){delete go.dataset.busy;pupd();st.style.color='#ff9d9d';st.textContent='Нет связи, попробуй ещё раз'})}
  }
  if(cprov.length)buildPay(panes.crypto,cprov,false);
  if(sprov.length)buildPay(panes.stars,sprov,true);
  if(i.pay&&i.pay.err)st.textContent='Другие способы пока недоступны: '+i.pay.err;
  function wait(inv){st.style.color='#9a9aa6';st.textContent='⏳ Ждём платёж…';clearInterval(poll);var t0=Date.now();
   poll=setInterval(function(){if(Date.now()-t0>(inv?6:20)*60e3){clearInterval(poll);st.textContent=inv?'Счёт закрыт: время на оплату вышло (5 минут). Создай новый.':'Платёж пока не найден. Он зачислится сам, как только придёт.';return}
    fetch('/api/rev',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(d){
     if(d&&d.arev>FANUP_SERVER.arev){clearInterval(poll);fetch('/api/state',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(s){if(s.state){try{sessionStorage.setItem('fanup_dep','1')}catch(e){}FANUP_SERVER.raw('playup',JSON.stringify(s.state));location.reload()}})}}).catch(function(){})},4000)}
  sel(window.__dpTab===2?'wd':'gram');
  if(window.__dpTab!==2&&window.__dpMenu){try{window.__dpMenu({c:c,hd:hd,bl:bl,tabs:tabs,panes:panes,sel:sel,TABS:TABS,close:close,bk:bk,st:st,i:i})}catch(e){}}
  window.__dpTab=1;
  document.body.appendChild(ov);
 }
 /* ===== вывод ===== */
 function buildWd(c,i){
  var bal=(window.S&&S.b)||0,rate=i.rate,minC=100,cur='gram',R=null;
  var cw=el('div','display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px'),cbs={};
  [['gram','Gram'],['usdt','USDT'],['stars','Stars']].forEach(function(t){var b=el('button','padding:12px 0;border-radius:12px;border:2px solid transparent;background:#1f1f23;color:#fff;font:700 15px system-ui;cursor:pointer',t[1]);b.type='button';b.setAttribute('data-noi18n','');b.onclick=function(){setCur(t[0])};cbs[t[0]]=b;cw.appendChild(b)});c.appendChild(cw);
  var card=el('div','background:#1f1f23;border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:14px 16px;margin-bottom:10px');
  var top=el('div','display:flex;justify-content:space-between;align-items:center;margin-bottom:6px');top.appendChild(el('div','color:#9a9aa6;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase','Сумма вывода'));
  var all=el('button','border:0;border-radius:9px;padding:5px 10px;background:#3b3b44;color:#fff;font:700 12px system-ui;cursor:pointer','Всё');top.appendChild(all);card.appendChild(top);
  var ir=el('div','display:flex;align-items:baseline;gap:8px'),inp=el('input','flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:800 34px system-ui;padding:0');inp.type='number';inp.inputMode='decimal';inp.step='any';inp.placeholder='0';ir.appendChild(inp);var unit=el('div','font:800 18px system-ui;color:#ffd23d','Gram');unit.setAttribute('data-noi18n','');ir.appendChild(unit);card.appendChild(ir);
  var get=el('div','margin-top:6px;font-weight:700;font-size:14px;color:#6fb1fc');card.appendChild(get);
  var av=el('div','margin-top:4px;font-size:12px;color:#9a9aa6');card.appendChild(av);c.appendChild(card);
  var ac=el('div','background:#1f1f23;border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:12px 16px;margin-bottom:12px');var al=el('div','color:#9a9aa6;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px','Адрес TON-кошелька');ac.appendChild(al);
  var ad=el('input','width:100%;box-sizing:border-box;background:none;border:0;outline:0;color:#fff;font:600 14px ui-monospace,monospace;padding:4px 0');ad.placeholder='UQ… или EQ…';ad.autocapitalize='off';ad.spellcheck=false;try{ad.value=localStorage.getItem('fanup_wa')||''}catch(e){}ac.appendChild(ad);c.appendChild(ac);
  var go=el('button','width:100%;padding:16px;border-radius:16px;border:0;font:800 17px system-ui;color:#141000;background:#ffcc00;box-shadow:none;cursor:pointer;margin-bottom:8px','Вывести');c.appendChild(go);
  var wl=el('div','display:none;color:#ffd23d;background:rgba(255,210,61,.1);border-radius:12px;padding:10px 12px;margin-bottom:10px;font-size:13px;line-height:1.4');var wt=el('div','font-weight:700','Осталось отыграть перед выводом'),wv=el('div','font:800 20px system-ui;margin:4px 0');wv.setAttribute('data-noi18n','');wl.appendChild(wt);wl.appendChild(wv);wl.appendChild(el('div','color:#b4b4c0','Делай ставки в любых играх — вывод откроется, когда остаток станет нулём.'));c.insertBefore(wl,go);
  var msg=el('div','text-align:center;font-size:14px;min-height:20px;margin-bottom:6px;color:#9a9aa6');c.appendChild(msg);
  c.appendChild(el('div','color:#9a9aa6;font-size:12px;line-height:1.45;margin-bottom:12px','Заявки обрабатываются вручную, обычно в течение нескольких часов. Проверь получателя: перевод не тому вернуть нельзя. Комиссию сети оплачиваем мы.'));
  var hl=el('div','');c.appendChild(hl);
  function val(){var v=parseFloat(String(inp.value).replace(',','.'));return isFinite(v)&&v>0?v:0}
  /* всё считаем в сотых Gram, а игрок вводит в выбранной валюте */
  function ready(){return cur==='gram'||!!(R&&R.gramUsd>0)}
  function px(){return cur==='stars'?R.starUsd:1}
  function need(v){return cur==='gram'?Math.round(v*100):ready()?Math.ceil(v*px()/R.gramUsd*100-1e-7):0}
  function inCur(c,up){if(cur==='gram')return c/100;var x=c/100*R.gramUsd/px(),k=cur==='stars'?1:100;return (up?Math.ceil(x*k-1e-7):Math.floor(x*k+1e-7))/k}
  function show(v){return (cur==='stars'?String(v):money(v,2))+' '+(cur==='gram'?'Gram':cur==='usdt'?'USDT':'Stars')}
  function minTxt(){return 'Минимум для вывода — '+show(inCur(minC,true))}
  var okAd=function(a){return /^0:[0-9a-fA-F]{64}$/.test(a)||/^[A-Za-z0-9_-]{48}$/.test(a)};
  function topBal(){i.showBal(cur!=='gram'&&ready()?show(inCur(Math.floor((window.S&&S.b)||0))):'')}
  c._top=topBal;
  function upd(){var v=val(),b=Math.floor((window.S&&S.b)||0);if(c.style.display!=='none')topBal();
   get.textContent=!ready()?'Курс временно недоступен, попробуй позже':(cur==='gram'&&need(v)>=minC?'≈ '+money(v/rate,3)+' TON':'');
   av.textContent=ready()?'Доступно: '+show(inCur(b))+' · минимум '+show(inCur(minC,true)):'';pend=0;go.textContent='Вывести';wager()}
  function wager(){var w=Math.floor((window.S&&S.wg)||0);wl.style.display=w>0?'':'none';wv.textContent=(w/100).toFixed(2).replace('.',',')+' Gram';go.disabled=w>0;go.style.opacity=w>0?.45:1}
  var pend=0;inp.oninput=upd;ad.oninput=function(){pend=0;go.textContent='Вывести'};
  function money(v,d){return v.toFixed(d).replace('.',',')}
  function saved(k){try{return localStorage.getItem(k)||''}catch(e){return ''}}
  function setCur(k){cur=k;inp.value='';unit.textContent=k==='gram'?'Gram':k==='usdt'?'USDT':'Stars';inp.step=k==='stars'?'1':'any';Object.keys(cbs).forEach(function(x){cbs[x].style.borderColor=x===k?'#8470de':'transparent'});
   var s=k==='stars';al.textContent=s?'Твой @username в Telegram':k==='usdt'?'Адрес кошелька для USDT (сеть TON)':'Адрес TON-кошелька';ad.placeholder=s?'@username':'UQ… или EQ…';
   var un='';try{un=Telegram.WebApp.initDataUnsafe.user.username||''}catch(e){}ad.value=s?(un?'@'+un:''):saved('fanup_wa');msg.textContent='';upd();
   if(k!=='gram')fetch('/api/rates').then(function(r){return r.json()}).then(function(d){R=d;upd()}).catch(function(){})}
  all.onclick=function(){if(!ready())return;inp.value=String(inCur(Math.floor((window.S&&S.b)||0)));upd()};
  go.onclick=function(){var v=val(),a=ad.value.trim();msg.style.color='#ff9d9d';
   if(!ready()){msg.textContent='Курс временно недоступен, попробуй позже';return}
   v=cur==='stars'?Math.floor(v):Math.floor(v*100+1e-7)/100;var n=need(v);
   if(n<minC){msg.textContent=minTxt();return}if(n>((window.S&&S.b)||0)){msg.textContent='Не хватает баланса';return}if(cur==='stars'?!/^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(a):!okAd(a)){msg.textContent=cur==='stars'?'Укажи @username в Telegram':'Проверь адрес кошелька';return}
   if(!pend){pend=1;msg.style.color='#ffd23d';msg.textContent='Проверь получателя ещё раз и нажми «Подтвердить»'+(cur==='gram'?'':' (спишется ≈ '+money(n/100,2)+' Gram)');go.textContent='Подтвердить: '+show(v);return}
   go.disabled=true;msg.style.color='#9a9aa6';msg.textContent='Отправляем заявку…';
   fetch('/api/withdraw',{method:'POST',headers:FANUP_SERVER.hdr({'Content-Type':'application/json'}),body:JSON.stringify({coins:n,amount:v,addr:a,cur:cur})}).then(function(r){return r.json().then(function(j){return{s:r.status,j:j}})}).then(function(x){go.disabled=false;pend=0;go.textContent='Вывести';
    if(x.s!==200){msg.style.color='#ff9d9d';msg.textContent=x.j.error||'Ошибка';return}
    if(cur!=='stars')try{localStorage.setItem('fanup_wa',a)}catch(e){}try{FANUP_SERVER.apply(x.j.state)}catch(e){}inp.value='';upd();msg.style.color='#3ddc84';msg.textContent='✅ Заявка отправлена. Монеты списаны, ждём выплату';hist()}).catch(function(){go.disabled=false;msg.style.color='#ff9d9d';msg.textContent='Нет связи, попробуй ещё раз'})};
  function hist(){fetch('/api/withdrawals',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(l){if(!l||!l.length){hl.innerHTML='';return}hl.innerHTML='';hl.appendChild(el('div','font-weight:700;margin-bottom:6px','Мои выводы'));
    var S2={pending:['⏳ ждёт выплаты','#ffd23d'],paid:['✅ выплачено','#3ddc84'],rejected:['↩️ отклонён, монеты возвращены','#9a9aa6']};
    l.forEach(function(x){var r=el('div','display:flex;justify-content:space-between;gap:8px;background:#1f1f23;border-radius:12px;padding:10px 12px;margin-bottom:6px;font-size:13px');r.appendChild(el('span','','#'+x.id+' · '+(x.coins/100).toFixed(2).replace('.',',')+' Gram'+(x.cur&&x.cur!=='gram'?' → '+x.amount+(x.cur==='usdt'?' USDT':' Stars'):'')));var s=S2[x.status]||[x.status,'#9a9aa6'];r.appendChild(el('span','color:'+s[1]+';text-align:right',s[0]));hl.appendChild(r)})}).catch(function(){})}
  hist();setCur('gram');
 }

 window.__dpOpen=open;
 /* кнопки бота «Битва кейсов» и «Кейсы» открывают игру сразу на нужном экране */
 var to=new URLSearchParams(location.search).get('go');if(to==='cb'||to==='cases')addEventListener('load',function(){setTimeout(function(){try{to==='cb'?window.go('cb'):window.tab('cases')}catch(e){}},100)});
 if(document.readyState==='complete')setTimeout(init,500);else addEventListener('load',function(){setTimeout(init,500)});
})();
/* ===== ChickyUp: вкладка «Профиль» ===== */
(function(){
 var css=`
#v-prof{padding:6px 0 24px;font-family:Montserrat,system-ui,-apple-system,"Segoe UI",sans-serif}
#v-prof button,.pf-sh button{font-family:inherit}
.pf-gem{display:inline-flex;flex:none;width:1em;height:1em;border-radius:50%;background:linear-gradient(135deg,#7cc8ff,#2f6bff);box-shadow:0 0 10px rgba(47,155,255,.45)}
.pf-gem svg{width:100%;height:100%;display:block}
.pf-me{position:relative;overflow:hidden;border-radius:26px;padding:16px 16px 6px;background:linear-gradient(150deg,#43475f 0%,#2f3350 38%,#252942 100%);border:1px solid rgba(255,255,255,.1);box-shadow:0 10px 30px rgba(0,0,0,.25);margin-bottom:14px}
.pf-me:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.55;background-image:radial-gradient(circle,rgba(255,255,255,.6) 0 1.3px,transparent 1.9px),radial-gradient(circle,rgba(255,255,255,.45) 0 1px,transparent 1.6px),radial-gradient(circle,rgba(255,255,255,.4) 0 1.2px,transparent 1.8px);background-size:137px 113px,91px 149px,173px 97px;background-position:23px 31px,61px 9px,4px 63px}
.pf-top{position:relative;display:flex;align-items:center;gap:14px}
.pf-av{position:relative;width:66px;height:66px;flex:none;border-radius:50%;padding:3px;box-sizing:border-box;background:linear-gradient(160deg,rgba(255,255,255,.5),rgba(255,255,255,.08));box-shadow:0 6px 16px rgba(0,0,0,.35)}
.pf-ai{width:100%;height:100%;border-radius:50%;overflow:hidden;border:2px solid #262a44;box-sizing:border-box;background:linear-gradient(135deg,#6a5cff,#2aa6e0);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:26px;color:#fff}
.pf-ai img{width:100%;height:100%;object-fit:cover;display:block}
.pf-av .pf-orb{position:absolute;right:-3px;bottom:-1px}
.pf-nw{min-width:0;flex:1}
.pf-nm{font-weight:800;font-size:22px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-sub{display:flex;gap:8px;align-items:center;margin-top:6px;color:#a7abcb;font-size:13px;font-weight:600;flex-wrap:wrap}
.pf-chip{border:0!important;background:rgba(0,0,0,.25)!important;color:#c9cbee!important;border-radius:9px!important;padding:3px 8px!important;font-size:12px!important;font-weight:700!important;cursor:pointer}
.pf-hr{position:relative;height:1px;background:rgba(255,255,255,.1);margin:16px 0}
.pf-bl{position:relative;text-align:center;color:#a9acc9;font-size:15px;font-weight:700}
.pf-bv{position:relative;display:flex;align-items:center;justify-content:center;gap:12px;margin:10px 0 18px;font-weight:900;font-size:42px;line-height:1}
.pf-bv .pf-gem{width:36px;height:36px}
.pf-btns{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pf-btns button{height:52px;border-radius:26px!important;font-size:17px!important;font-weight:800!important;padding:0!important;cursor:pointer;color:#fff!important}
.pf-b1{background:linear-gradient(90deg,#5a6cff,#7d5cf2)!important;box-shadow:0 8px 22px rgba(102,92,255,.45),inset 0 1px 0 rgba(255,255,255,.25)}
.pf-b2{background:rgba(255,255,255,.03)!important;border:1.5px solid rgba(255,255,255,.14)!important}
.pf-lv{position:relative;display:flex;align-items:center;gap:12px;padding:0 0 10px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pf-lvm{flex:1;min-width:0}
.pf-lvt{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:2px 8px;font-size:15px;font-weight:700}
.pf-lvt>span{display:flex;align-items:center;gap:6px;white-space:nowrap}
.pf-lvt i{font-style:normal;color:#8b8fb8;font-size:13px}
.pf-lvr{color:#a9acc9;font-size:13px;font-weight:600;white-space:nowrap;display:flex;align-items:center;gap:4px}
.pf-lvr b{color:#fff;font-weight:800}
.pf-lvr .pf-gem{width:14px;height:14px}
.pf-bar{height:7px;border-radius:4px;background:rgba(255,255,255,.08);margin-top:10px;overflow:hidden}
.pf-bar div{height:100%;border-radius:4px;background:linear-gradient(90deg,#9ea6ff,#d6d9ff);box-shadow:0 0 8px rgba(158,166,255,.6)}
.pf-chev{color:#8b8fb8;font-size:24px;font-weight:500;flex:none;font-style:normal;line-height:1}
.pf-orb{display:inline-block;flex:none;border-radius:50%;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.95) 0,rgba(255,255,255,.35) 14%,rgba(255,255,255,0) 34%),radial-gradient(circle at 50% 46%,var(--oc) 0,var(--oc) 36%,#101126 100%);box-shadow:inset -2px -3px 6px rgba(0,0,0,.45),0 0 0 2px #1d2036,0 3px 8px rgba(0,0,0,.45)}
.pf-card{background:#232846;border:1px solid rgba(255,255,255,.06);border-radius:24px;padding:16px;margin-bottom:14px;overflow:hidden}
.pf-ih{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.pf-ii{width:50px;height:50px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:26px;background:radial-gradient(circle at 35% 30%,#b29bff,#5b3fd6 72%);box-shadow:0 4px 14px rgba(110,80,255,.4)}
.pf-it{flex:1;min-width:0}
.pf-it b{display:block;font-size:25px;font-weight:900;line-height:1.1}
.pf-it span{display:flex;align-items:center;gap:5px;color:#9aa0c8;font-size:15px;font-weight:700;margin-top:4px}
.pf-it .pf-gem{width:16px;height:16px}
.pf-all{border:0!important;background:none!important;color:#9fa6ff!important;font-size:16px!important;font-weight:700!important;padding:0!important;cursor:pointer;white-space:nowrap}
.pf-inv{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px 2px;scroll-snap-type:x proximity}
.pf-inv::-webkit-scrollbar{display:none}
.pf-gi{position:relative;flex:0 0 98px;height:120px;border-radius:18px;background:linear-gradient(180deg,#30489a 0%,#26397c 55%,#1f2e65 100%);border:1px solid rgba(130,160,255,.28);box-shadow:inset 0 -4px 0 #3b7bff;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:12px 4px 14px;box-sizing:border-box;cursor:pointer;scroll-snap-align:start}
.pf-gi .im{height:62px;display:flex;align-items:center;justify-content:center}
.pf-gi .pr{display:flex;align-items:center;gap:5px;font-weight:800;font-size:17px;white-space:nowrap}
.pf-gi .pr.s{font-size:14px}
.pf-gi .pr .pf-gem{width:17px;height:17px}
.pf-gi .cn{position:absolute;top:7px;right:7px;background:rgba(10,12,30,.55);border-radius:10px;padding:2px 7px;font-size:11px;font-weight:800}
.pf-emp{color:#9aa0c8;font-size:14px;font-weight:600;text-align:center;padding:14px 0 6px}
.pf-sth{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:24px 2px 12px}
.pf-sth b{font-size:26px;font-weight:900}
.pf-per{border:0!important;background:none!important;color:#9aa0c8!important;font-size:15px!important;font-weight:600!important;padding:0!important;cursor:pointer;white-space:nowrap}
.pf-best{position:relative;display:flex;align-items:center;gap:14px;border-radius:24px;padding:16px 18px;margin-bottom:10px;background:linear-gradient(100deg,#423f4b 0%,#30324a 42%,#242947 100%);border:1.5px solid rgba(214,180,96,.5)}
.pf-bwi{width:86px;height:86px;flex:none;display:flex;align-items:center;justify-content:center;font-size:60px;border-radius:50%;background:radial-gradient(circle,rgba(255,200,90,.22),transparent 68%);filter:drop-shadow(0 6px 10px rgba(0,0,0,.45))}
.pf-bwi.off{filter:grayscale(1);opacity:.45}
.pf-bwm{min-width:0}
.pf-bwm small{display:block;color:#a9acc9;font-size:15px;font-weight:700}
.pf-bwv{display:flex;align-items:center;gap:9px;font-size:36px;font-weight:900;line-height:1.15;margin:3px 0 7px}
.pf-bwv span{background:linear-gradient(180deg,#ffe68f,#ffc42c);-webkit-background-clip:text;background-clip:text;color:transparent}
.pf-bwv .pf-gem{width:28px;height:28px}
.pf-bwg{display:flex;align-items:center;gap:10px;color:#a9acc9;font-size:16px;font-weight:600;white-space:nowrap}
.pf-x{background:rgba(48,209,120,.16);color:#3ddc84;border-radius:12px;padding:4px 10px;font-weight:800;font-size:15px}
.pf-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pf-st{background:#232846;border:1px solid rgba(255,255,255,.06);border-radius:22px;padding:15px 16px 16px;min-width:0}
.pf-st.tap{cursor:pointer}
.pf-st small{display:block;color:#9aa0c8;font-size:15px;font-weight:700}
.pf-st b{display:flex;align-items:center;gap:7px;font-size:27px;font-weight:900;margin-top:7px;line-height:1.15;white-space:nowrap}
.pf-st b.s{font-size:21px}
.pf-st b .pf-gem{width:22px;height:22px}
.pf-st span{display:block;color:#9aa0c8;font-size:14px;font-weight:600;margin-top:9px}
.pf-st .fg{display:flex;align-items:center;gap:10px;margin-top:8px;font-size:18px;font-weight:800;min-width:0}
.pf-st .fg i{width:40px;height:40px;border-radius:12px;flex:none;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:23px;background:radial-gradient(circle at 35% 30%,#ffb44d,#c2410c 78%);box-shadow:0 3px 10px rgba(255,120,40,.35)}
.pf-st .fg em{font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-lk{background:#232846;border:1px solid rgba(255,255,255,.06);border-radius:24px;padding:4px 0;margin-top:16px}
.pf-lr{position:relative;display:flex;align-items:center;gap:14px;padding:12px 16px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pf-lr+.pf-lr:before{content:"";position:absolute;left:16px;right:16px;top:0;height:1px;background:rgba(255,255,255,.08)}
.pf-lr .ic{width:44px;height:44px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 4px 12px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.3)}
.pf-lr b{flex:1;font-size:17px;font-weight:700}
.pf-lr small{color:#9aa0c8;font-size:14px;font-weight:600}
.pf-sh{position:fixed;inset:0;z-index:99990;background:rgba(4,4,18,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;font-family:Montserrat,system-ui,-apple-system,sans-serif}
.pf-sh>div{width:100%;max-width:480px;max-height:82vh;overflow:auto;background:linear-gradient(180deg,#272b4b,#181a33);color:#fff;border-radius:26px 26px 0 0;padding:18px 16px calc(22px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font-size:14px;line-height:1.5;animation:pfUp .25s ease-out}
@keyframes pfUp{from{transform:translateY(40px);opacity:0}}
.pf-shh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.pf-shh h3{margin:0;font-size:20px;font-weight:900}
.pf-shx{width:34px;height:34px;flex:none;padding:0!important;border-radius:50%!important;background:rgba(255,255,255,.08)!important;color:#c9cbee!important;font-size:15px!important;cursor:pointer}
.pf-sh p{margin:0 0 10px;color:#d3d4f2}.pf-sh ul{padding-left:18px;margin:0}.pf-sh li{margin-bottom:6px;color:#d3d4f2}
.pf-note{color:#9aa0c8;font-size:12px;font-weight:600;margin:-4px 0 8px}
.pf-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid rgba(255,255,255,.07)}
.pf-row:first-child{border-top:0}
.pf-row .e{width:40px;height:40px;border-radius:13px;background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center;font-size:20px;flex:none}
.pf-row .m{flex:1;min-width:0}.pf-row .m b{display:block;font-size:15px;font-weight:700}.pf-row .m span{color:#9aa0c8;font-size:12px;font-weight:600}
.pf-row .r{text-align:right;font-size:15px;font-weight:800;white-space:nowrap}.pf-row .r span{display:block;color:#9aa0c8;font-size:11px;font-weight:600}
.pf-row.cur{background:rgba(106,92,255,.16);border-radius:14px;padding:10px;border-top-color:transparent}
.pf-row.cur+.pf-row{border-top-color:transparent}
.pf-mini{height:4px;border-radius:2px;background:rgba(255,255,255,.07);margin-top:5px;overflow:hidden}.pf-mini div{height:100%;background:linear-gradient(90deg,#6a5cff,#4fd8ff)}
.pf-g{color:#3ddc84!important}.pf-r{color:#ff5d6c!important}.pf-y{color:#ffd23d!important}
.pf-tabs{display:flex;background:rgba(0,0,0,.25);border-radius:14px;padding:4px;margin-bottom:8px}
.pf-tabs button{flex:1;border:0!important;background:none!important;color:#9aa0c8!important;font-size:14px!important;font-weight:700!important;padding:9px!important;border-radius:10px!important;cursor:pointer}
.pf-tabs button.on{background:#4a4f94!important;color:#fff!important}
.pf-ach{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pf-ac{border-radius:16px;padding:12px;background:rgba(0,0,0,.22);border:1px solid rgba(255,255,255,.06)}
.pf-ac.on{background:linear-gradient(160deg,rgba(106,92,255,.32),rgba(79,216,255,.1));border-color:rgba(138,128,255,.5)}
.pf-ac .e{font-size:28px;line-height:1.2}.pf-ac:not(.on) .e{filter:grayscale(1);opacity:.45}
.pf-ac b{display:block;font-size:14px;font-weight:800;margin-top:4px}.pf-ac span{display:block;color:#9aa0c8;font-size:12px;font-weight:600;line-height:1.35}
`;
 var GM={cases:['📦','Кейсы'],upgrade:['⬆️','Апгрейд'],slots:['🎰','Слоты'],dice:['🎲','Дайсы'],mines:['💣','Мины'],bunny:['🐰','Зайчик'],race:['🏁','Гонка шариков'],battle:['⚔️','Битва кейсов'],rocket:['🚀','Ракета'],jackpot:['🏆','Джекпот'],pvp:['❄️','Ice vs Fire']};
 var LV=[[0,'🐣','Цыплёнок','#8a80ff'],[5000,'🥉','Бронза','#cd7f4a'],[20000,'🥈','Серебро','#b8c4d8'],[100000,'🥇','Золото','#ffc83d'],[500000,'💠','Платина','#4fd8ff'],[2000000,'💎','Алмаз','#5f9bff'],[10000000,'👑','Легенда','#ff5d9c']];
 var ACH=[['🎮','Первая игра','Сыграй 1 игру',function(s){return s.n>=1}],['🏅','Первая победа','Выиграй хотя бы раз',function(s){return s.w>=1}],['🔥','В ударе','Серия из 5 побед подряд',function(s){return (s.bs||0)>=5}],['💯','Сотка','Сыграй 100 игр',function(s){return s.n>=100}],['⚡','Икс десять','Выигрыш ×10 и больше',function(s){return s.xm&&s.xm.x>=10}],
  ['🚀','В космос','Выигрыш ×100 и больше',function(s){return s.xm&&s.xm.x>=100}],['🐋','Хайроллер','Ставка от 100 Gram',function(s){return (s.mb||0)>=10000}],['💰','Оборотистый','Оборот 1 000 Gram',function(s){return s.t>=100000}],['🎁','Коллекционер','10 подарков в инвентаре',function(s,c){return c>=10}],['🌈','Всё попробовал','Сыграй во все 11 режимов',function(s){return Object.keys(s.gm||{}).length>=11}]];
 var GEM='<i class="pf-gem"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8.2h10L12 18z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 8.2V18" stroke="#fff" stroke-width="1.8"/></svg></i>';
 var NB=' ';
 function el(t,cls,txt){var e=document.createElement(t);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
 function gem(e){e.insertAdjacentHTML('beforeend',GEM);return e}
 function F(n){return (Math.floor(n)/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})}
 function K(n){n=n/100;return n>=1e6?(n/1e6).toFixed(1).replace('.',',')+'M':n>=1e4?(n/1e3).toFixed(1).replace('.',',')+'K':F(n*100)}
 function X(x){return '×'+String(x).replace('.',',')}
 function ago(t){var d=(Date.now()-t)/1000;return d<60?'только что':d<3600?Math.floor(d/60)+' мин назад':d<86400?Math.floor(d/3600)+' ч назад':Math.floor(d/86400)+' дн назад'}
 function dt(t){return new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})}
 function tgU(){try{var u=Telegram.WebApp.initDataUnsafe.user;if(u)return u}catch(e){}return{first_name:'Игрок'}}
 function plural(n,a,b,c){n=Math.abs(n)%100;var m=n%10;return n>10&&n<20?c:m==1?a:m>=2&&m<=4?b:c}
 function orb(col,sz){var o=el('i','pf-orb');o.style.setProperty('--oc',col);o.style.width=o.style.height=sz+'px';return o}
 function lvl(T){var li=0;LV.forEach(function(r,i){if(T>=r[0])li=i});return li}
 function sheet(title,body){
  var o=el('div','pf-sh'),c=el('div');o.appendChild(c);
  var hd=el('div','pf-shh');hd.appendChild(el('h3','',title));var x=el('button','pf-shx','✕');x.onclick=function(){o.remove()};hd.appendChild(x);c.appendChild(hd);
  if(typeof body==='string'){var b=el('div');b.innerHTML=body;c.appendChild(b)}else c.appendChild(body);
  o.onclick=function(e){if(e.target===o)o.remove()};document.body.appendChild(o);return c}
 /* статистика за 30 дней: если первая игра была меньше 30 дней назад, всё время = 30 дней; иначе суммируем дни с сервера */
 function agg(s,all){
  var z={n:s.n||0,t:s.t||0,p:s.p||0,w:s.w||0,gm:s.gm||{},bw:s.bw||null};
  if(all||!s.f||s.f>=Date.now()-30*864e5)return z;
  var d=s.d||{},cut=new Date(Date.now()-29*864e5).toISOString().slice(0,10),r={n:0,t:0,p:0,w:0,gm:{},bw:null};
  Object.keys(d).forEach(function(k){if(k<cut)return;var x=d[k]||{};r.n+=x.n||0;r.t+=x.t||0;r.p+=x.p||0;r.w+=x.w||0;Object.keys(x.gm||{}).forEach(function(g){r.gm[g]=(r.gm[g]||0)+x.gm[g]});if(x.bw&&(!r.bw||x.bw.v>r.bw.v))r.bw=x.bw});
  return r;
 }
 var W=null,per=0,hTab=0;
 function render(){
  var v=document.getElementById('v-prof');if(!v)return;
  var S0=window.S||{},s=S0.stats||{},u=tgU(),T=s.t||0,li=lvl(T),L=LV[li],N=LV[li+1],pct=N?Math.max(3,Math.min(100,(T-L[0])/(N[0]-L[0])*100)):100;
  var sy=window.scrollY;v.innerHTML='';
  /* ===== карточка игрока ===== */
  var me=el('div','pf-me'),top=el('div','pf-top'),av=el('div','pf-av'),ai=el('div','pf-ai'),ini=(u.first_name||u.username||'?').trim().charAt(0).toUpperCase();
  if(u.photo_url){var im=new Image();im.alt='';im.referrerPolicy='no-referrer';im.onerror=function(){im.remove();ai.textContent=ini};im.src=u.photo_url;ai.appendChild(im)}else ai.textContent=ini;ai.setAttribute('data-ini',u.first_name||u.username||'?');
  av.appendChild(ai);av.appendChild(orb(L[3],20));top.appendChild(av);
  var nw=el('div','pf-nw');nw.appendChild(el('div','pf-nm',[u.first_name,u.last_name].filter(Boolean).join(' ')||'Игрок'));
  var sb=el('div','pf-sub');if(u.username)sb.appendChild(el('span','','@'+u.username));
  if(u.id){var idb=el('button','pf-chip','ID '+u.id+' ⧉');idb.onclick=function(){try{navigator.clipboard.writeText(String(u.id));idb.textContent='Скопировано ✓';setTimeout(function(){idb.textContent='ID '+u.id+' ⧉'},1500)}catch(e){}};sb.appendChild(idb)}
  if(W&&W.since)sb.appendChild(el('span','','в игре с '+dt(W.since)));
  if(sb.childNodes.length)nw.appendChild(sb);top.appendChild(nw);me.appendChild(top);
  me.appendChild(el('div','pf-hr'));
  me.appendChild(el('div','pf-bl','Баланс'));
  var bv=gem(el('div','pf-bv')),bn=el('span','',F(S0.b||0));bn.id='pfBal';bv.appendChild(bn);me.appendChild(bv);
  var bt=el('div','pf-btns'),b1=el('button','pf-b1','Пополнить'),b2=el('button','pf-b2','Вывести');b1.onclick=function(){window.__dpOpen&&__dpOpen(1)};b2.onclick=function(){window.__dpOpen&&__dpOpen(2)};bt.appendChild(b1);bt.appendChild(b2);me.appendChild(bt);
  me.appendChild(el('div','pf-hr'));
  var lr=el('div','pf-lv');lr.appendChild(orb(L[3],38));var lm=el('div','pf-lvm'),lt=el('div','pf-lvt'),ln=el('span');ln.appendChild(el('b','',L[2]));if(N){ln.appendChild(el('i','','↗'));ln.appendChild(el('b','',N[2]))}lt.appendChild(ln);
  var lrt=el('span','pf-lvr');if(N){lrt.appendChild(document.createTextNode('ещё'));lrt.appendChild(el('b','',K(N[0]-T)));gem(lrt)}else lrt.textContent='макс. уровень';lt.appendChild(lrt);lm.appendChild(lt);
  var br=el('div','pf-bar'),bi=el('div');bi.style.width=pct+'%';br.appendChild(bi);lm.appendChild(br);lr.appendChild(lm);lr.appendChild(el('i','pf-chev','›'));lr.onclick=function(){levels(T)};me.appendChild(lr);
  v.appendChild(me);
  /* ===== инвентарь ===== */
  var inv=S0.g||{},FX=window.FX,ik=Object.keys(inv).map(Number).filter(function(k){return inv[k]>0}),ic=0,ivs=0;ik.forEach(function(k){ic+=inv[k];if(FX)ivs+=FX.cv(k)*inv[k]});
  var vc=el('div','pf-card'),vh=el('div','pf-ih');vh.appendChild(el('div','pf-ii','🎁'));var vt=el('div','pf-it');vt.appendChild(el('b','','Инвентарь'));
  var vs=el('span','',ic+NB+plural(ic,'подарок','подарка','подарков')+' · '+F(ivs));gem(vs);vt.appendChild(vs);vh.appendChild(vt);
  var all=el('button','pf-all','Все ›');all.onclick=function(){window.tab('inv')};vh.appendChild(all);vc.appendChild(vh);
  if(ic&&FX){var vg=el('div','pf-inv');ik.sort(function(a,b){return FX.cv(b)-FX.cv(a)}).slice(0,20).forEach(function(k){var d=el('div','pf-gi'),m=el('div','im'),pv=F(FX.cv(k));m.innerHTML=FX.im(k,60);d.appendChild(m);if(inv[k]>1)d.appendChild(el('div','cn','×'+inv[k]));var pr=gem(el('div','pr'+(pv.length>6?' s':''),pv));d.appendChild(pr);d.onclick=function(){window.tab('inv')};vg.appendChild(d)});vc.appendChild(vg)}
  else vc.appendChild(el('div','pf-emp','Пока пусто — открой кейс, и подарки появятся здесь'));
  v.appendChild(vc);
  /* ===== моя статистика ===== */
  var A=agg(s,per==1),n=A.n,w=A.w,sh=el('div','pf-sth');sh.appendChild(el('b','','Моя статистика'));var pb=el('button','pf-per',per?'за всё время ▾':'за 30 дней ▾');pb.onclick=function(){per=per?0:1;render()};sh.appendChild(pb);v.appendChild(sh);
  var bw=A.bw,bg=bw&&GM[bw.g]||['🏆',''],be=el('div','pf-best');be.appendChild(el('div','pf-bwi'+(bw?'':' off'),bg[0]));var bm=el('div','pf-bwm');bm.appendChild(el('small','','Лучший выигрыш'));
  var bvv=el('div','pf-bwv');bvv.appendChild(el('span','',bw?F(bw.v):'—'));if(bw)gem(bvv);bm.appendChild(bvv);
  var bgl=el('div','pf-bwg');if(bw){bgl.appendChild(el('span','pf-x',X(bw.x)));bgl.appendChild(document.createTextNode(bg[1]))}else bgl.textContent='Ещё впереди';bm.appendChild(bgl);be.appendChild(bm);v.appendChild(be);
  var g=el('div','pf-grid');
  function tile(lbl,val,sub,cur){var d=el('div','pf-st');d.appendChild(el('small','',lbl));var b=el('b',String(val).length>7?'s':'',val);if(cur)gem(b);d.appendChild(b);if(sub)d.appendChild(el('span','',sub));g.appendChild(d);return d}
  tile('Оборот',F(A.t),null,1);
  tile('Игр сыграно',String(n));
  tile('Выигрышей',String(w),(n?Math.round(w/n*100):0)+NB+'% раундов');
  var ks=Object.keys(A.gm).filter(function(k){return GM[k]&&A.gm[k]>0}).sort(function(a,b){return A.gm[b]-A.gm[a]}),fv=ks[0],fd=el('div','pf-st tap');fd.appendChild(el('small','','Любимая игра'));
  var fg=el('div','fg');fg.appendChild(el('i','',fv?GM[fv][0]:'🎮'));fg.appendChild(el('em','',fv?GM[fv][1]:'—'));fd.appendChild(fg);fd.appendChild(el('span','',fv?Math.round(A.gm[fv]/n*100)+NB+'% ставок':'сыграй во что-нибудь'));fd.onclick=function(){games(s)};g.appendChild(fd);
  v.appendChild(g);
  /* ===== ссылки ===== */
  var got=ACH.filter(function(x){return x[3](s,ic)}).length,lk=el('div','pf-lk');
  [['🏅','linear-gradient(145deg,#ffd75e,#f08a1c)','Достижения',got+' из '+ACH.length,function(){achs(s,ic)}],
   ['🕘','linear-gradient(145deg,#6ec3ff,#3a5bff)','История',null,function(){hist(s)}],
   ['🛡️','linear-gradient(145deg,#8f8bff,#4c35d6)','Честная игра',null,function(){sheet('🛡️ Честная игра','<p>Все результаты считаются на сервере криптографически стойким генератором случайных чисел. Баланс хранится только на сервере — изменить его из приложения нельзя.</p><p>В «Ракете» точка краша каждого раунда определяется заранее и одинакова для всех игроков; до краша её не видит никто.</p><p>В «Джекпоте» и «Ice vs Fire» ты играешь в общей комнате вместе с другими игроками.</p>')}],
   ['📜','linear-gradient(145deg,#4fe3b5,#159173)','Правила',null,function(){sheet('📜 Правила','<ul><li>Пополнение — от 0,1 TON на адрес из меню «Пополнить», обязательно с комментарием.</li><li>Вывод — от 1 Gram. Заявки обрабатываются вручную; одновременно можно иметь до 3 заявок.</li><li>Одна учётная запись на человека. Мультиаккаунты и использование ошибок ведут к блокировке.</li><li>Только 18+. Играй ответственно и не ставь больше, чем готов потерять.</li></ul>')}]
  ].forEach(function(x){var r=el('div','pf-lr'),ic2=el('div','ic',x[0]);ic2.style.background=x[1];r.appendChild(ic2);r.appendChild(el('b','',x[2]));if(x[3])r.appendChild(el('small','',x[3]));r.appendChild(el('i','pf-chev','›'));r.onclick=x[4];lk.appendChild(r)});
  v.appendChild(lk);
  window.scrollTo(0,sy);
 }
 /* ===== листы ===== */
 function levels(T){
  var li=lvl(T),b=el('div'),N=LV[li+1];
  b.appendChild(el('p','',N?'Уровень растёт от оборота — суммы всех ставок. До «'+N[2]+'» осталось '+F(N[0]-T)+' Gram.':'У тебя максимальный уровень — ты легенда!'));
  LV.forEach(function(r,i){var row=el('div','pf-row'+(i==li?' cur':''));row.appendChild(orb(r[3],34));var m=el('div','m');m.appendChild(el('b','',r[1]+' '+r[2]));m.appendChild(el('span','',r[0]?'от '+F(r[0]).replace(/,00$/,'')+' Gram оборота':'стартовый'));row.appendChild(m);
   row.appendChild(el('div','r '+(i<=li?'pf-g':''),i<li?'✓':i==li?'сейчас':''));b.appendChild(row)});
  sheet('Уровни',b);
 }
 function achs(s,ic){
  var b=el('div','pf-ach');ACH.forEach(function(x){var on=x[3](s,ic),d=el('div','pf-ac'+(on?' on':''));d.appendChild(el('div','e',x[0]));d.appendChild(el('b','',x[1]));d.appendChild(el('span','',(on?'✅ ':'🔒 ')+x[2]));b.appendChild(d)});
  sheet('🏅 Достижения',b);
 }
 function games(s){
  var b=el('div'),n=s.n||0,ks=Object.keys(s.gm||{}).filter(function(k){return GM[k]}).sort(function(a,c){return s.gm[c]-s.gm[a]});
  b.appendChild(el('div','pf-note','За всё время · '+n+NB+plural(n,'игра','игры','игр')));
  if(!ks.length)b.appendChild(el('div','pf-emp','Пока нет сыгранных игр'));
  ks.forEach(function(k){var c=s.gm[k],t=(s.gt||{})[k],r=el('div','pf-row');r.appendChild(el('div','e',GM[k][0]));var m=el('div','m');m.appendChild(el('b','',GM[k][1]));m.appendChild(el('span','',c+NB+plural(c,'игра','игры','игр')+' · '+Math.round(c/n*100)+'%'));var mb=el('div','pf-mini'),mi=el('div');mi.style.width=(c/s.gm[ks[0]]*100)+'%';mb.appendChild(mi);m.appendChild(mb);r.appendChild(m);
   var rr=el('div','r');if(t){var d=t[1]-t[0];rr.textContent=(d>=0?'+':'−')+F(Math.abs(d));rr.className='r '+(d>=0?'pf-g':'pf-r');rr.appendChild(el('span','','ставки '+K(t[0])))}else rr.textContent='—';r.appendChild(rr);b.appendChild(r)});
  sheet('🎯 По играм',b);
 }
 function hist(s){
  var box=el('div'),tb=el('div','pf-tabs'),hb=el('div');box.appendChild(tb);box.appendChild(hb);
  function draw(){
   tb.innerHTML='';hb.innerHTML='';[['Последние игры'],['Транзакции']].forEach(function(x,i){var b=el('button',i==hTab?'on':'',x[0]);b.onclick=function(){hTab=i;draw()};tb.appendChild(b)});
   if(hTab==0){var l=s.l||[];if(!l.length)hb.appendChild(el('div','pf-emp','Сыграй во что-нибудь — игры появятся здесь'));
    l.forEach(function(x){var k=GM[x[0]]||['🎮',x[0]],r=el('div','pf-row'),d=x[2]-x[1];r.appendChild(el('div','e',k[0]));var m=el('div','m');m.appendChild(el('b','',k[1]));m.appendChild(el('span','',ago(x[3])+' · ставка '+F(x[1])));r.appendChild(m);var rr=el('div','r '+(d>0?'pf-g':'pf-r'),(d>0?'+':'−')+F(Math.abs(d)));if(x[1]&&x[2])rr.appendChild(el('span','',X(Math.round(x[2]/x[1]*100)/100)));r.appendChild(rr);hb.appendChild(r)})}
   else{if(!W)hb.appendChild(el('div','pf-emp','Загрузка…'));else{var tx=[];(W.dep||[]).forEach(function(d){tx.push({t:d.created,c:d.coins,in:1})});(W.wd||[]).forEach(function(d){tx.push({t:d.created,c:d.coins,st:d.status,id:d.id})});tx.sort(function(a,b){return b.t-a.t});
    if(!tx.length)hb.appendChild(el('div','pf-emp','Пополнений и выводов пока не было'));
    else{var tw=el('div','pf-note','Пополнено: '+F(W.sumDep||0)+' Gram · выведено: '+F(W.sumWd||0)+' Gram');hb.appendChild(tw)}
    tx.slice(0,20).forEach(function(x){var r=el('div','pf-row');r.appendChild(el('div','e',x.in?'💎':'💸'));var m=el('div','m');m.appendChild(el('b','',x.in?'Пополнение':'Вывод #'+x.id));m.appendChild(el('span','',dt(x.t)));r.appendChild(m);var st={pending:['Ожидает','pf-y'],paid:['Выплачено','pf-g'],rejected:['Отклонено','pf-r']}[x.st]||['',''];var rr=el('div','r '+(x.in?'pf-g':''),(x.in?'+':'−')+F(x.c));if(!x.in)rr.appendChild(el('span',st[1],st[0]));r.appendChild(rr);hb.appendChild(r)})}}
  }
  draw();sheet('🕘 История',box);
 }
 function load(){if(!window.FANUP_SERVER||!FANUP_SERVER.ok)return;fetch('/api/wallet',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.ok?r.json():null}).then(function(d){if(d){W=d;if(on())render()}}).catch(function(){})}
 function on(){var v=document.getElementById('v-prof');return v&&v.classList.contains('on')}
 function init(){
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  if(!document.getElementById('pfFont')){var lf=document.createElement('link');lf.id='pfFont';lf.rel='stylesheet';lf.href='https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&display=swap';document.head.appendChild(lf)}
  var t0=window.tab;window.tab=function(t){var r=t0.apply(this,arguments);if(t==='prof'&&on()){window.scrollTo(0,0);render();load()}return r};
  setInterval(function(){if(!on())return;var b=document.getElementById('pfBal');if(b&&window.S)b.textContent=F(S.b||0)},1500);
 }
 if(document.readyState==='complete')init();else addEventListener('load',init);
})();

/* ===== ChickyUp: фон — падающие Пепе ===== */
(function(){
 var SRC='data:image/webp;base64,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';
 try{if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(e){}
 var img=new Image(),cv,cx,W=0,H=0,D=1,P=[],last=0,raf=0,N=22;
 function rnd(a,b){return a+Math.random()*(b-a)}
 function mk(first){
  var z=Math.random(),s=30+z*z*60;                      /* z: 0 — далеко, 1 — близко */
  return{x:rnd(-.05,1.05)*W,y:first?rnd(-.2,1)*H:-s*1.4-rnd(0,H*.4),s:s,
   v:22+z*58,a:.24+z*.4,ph:rnd(0,6.28),sw:rnd(10,26)*(.5+z),sf:rnd(.35,.9),r:rnd(-.5,.5),rv:rnd(-.35,.35),z:z}
 }
 function size(){D=Math.min(2,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*D;cv.height=H*D;cx.setTransform(D,0,0,D,0,0)}
 function frame(t){
  raf=requestAnimationFrame(frame);
  var dt=Math.min(.05,(t-last)/1000||.016);last=t;cx.clearRect(0,0,W,H);
  P.sort(function(a,b){return a.z-b.z});
  for(var i=0;i<P.length;i++){var p=P[i];p.y+=p.v*dt;p.ph+=p.sf*dt;p.r+=p.rv*dt*.35;
   if(p.y-p.s>H){P[i]=p=mk(false)}
   var x=p.x+Math.sin(p.ph)*p.sw,rot=Math.sin(p.ph*.9)*.35+p.r*.3,h=p.s*img.height/img.width;
   cx.globalAlpha=p.a;cx.save();cx.translate(x,p.y);cx.rotate(rot);cx.drawImage(img,-p.s/2,-h/2,p.s,h);cx.restore()}
  cx.globalAlpha=1;
 }
 function start(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
 function stop(){if(raf){cancelAnimationFrame(raf);raf=0}}
 img.onload=function(){
  cv=document.createElement('canvas');cv.id='pepeFall';cv.setAttribute('aria-hidden','true');
  cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
  var bg=document.getElementById('bgfx');if(bg&&bg.parentNode)bg.parentNode.insertBefore(cv,bg.nextSibling);else document.body.insertBefore(cv,document.body.firstChild);
  cx=cv.getContext('2d');size();for(var i=0;i<N;i++)P.push(mk(true));start();
  addEventListener('resize',function(){var ow=W;size();P.forEach(function(p){p.x=p.x/ow*W})});
  var OKV={'v-games':1,'v-cases':1,'v-inv':1,'v-rating':1,'v-prof':1,'v-bonus':1},shown=true;cv.style.transition='opacity .35s';
  function gate(){var v=document.querySelector('.view.on'),ok=!!(v&&OKV[v.id]);if(ok===shown)return;shown=ok;cv.style.opacity=ok?'1':'0';if(ok&&!document.hidden)start();else if(!ok)setTimeout(function(){if(!shown)stop()},400)}
  setInterval(gate,250);
  document.addEventListener('visibilitychange',function(){document.hidden?stop():(shown&&start())});
 };
 img.src=SRC;
})();
