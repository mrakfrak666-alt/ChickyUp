/* fanUP: синхронизация сохранения с сервером. Вставляется сервером в начало <head> игры. */
(function(){
 var KEY='playup',tg=window.Telegram&&Telegram.WebApp,init=(tg&&tg.initData)||'';
 try{tg&&tg.ready&&tg.ready();tg&&tg.expand&&tg.expand()}catch(e){}
 var q=new URLSearchParams(location.search),dev=q.get('dev');
 function hdr(x){x=x||{};if(init)x['X-Init-Data']=init;else if(dev)x['X-Dev-User']=dev;return x}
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
  try{if(sessionStorage.getItem('fanup_dep')){sessionStorage.removeItem('fanup_dep');note('💎 Пополнение получено')}}catch(e){}
 }
 function note(t){var d=document.createElement('div');d.textContent=t;d.style.cssText='position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:100000;background:#1fbf75;color:#fff;font:700 15px system-ui;padding:10px 18px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.4)';document.body.appendChild(d);setTimeout(function(){d.remove()},4000)}
 function el(t,css,txt){var e=document.createElement(t);if(css)e.style.cssText=css;if(txt!=null)e.textContent=txt;return e}
 function copy(txt,btn){var ok=function(){var o=btn.textContent;btn.textContent='Скопировано';setTimeout(function(){btn.textContent=o},1200)};try{navigator.clipboard.writeText(txt).then(ok,function(){fb()})}catch(e){fb()}function fb(){var t=el('textarea','position:fixed;opacity:0');t.value=txt;document.body.appendChild(t);t.select();try{document.execCommand('copy');ok()}catch(e){}t.remove()}}
 function link(u){var tg=window.Telegram&&Telegram.WebApp;try{if(tg&&tg.openLink&&/^https/.test(u)){tg.openLink(u);return}}catch(e){}if(!window.open(u,'_blank'))location.href=u}
 var poll=null;
 function open(t){window.__dpTab=t||1;
  fetch('/api/deposit/info',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(i){if(!i.address)throw 0;draw(i)}).catch(function(){note('Не удалось открыть пополнение')});
 }
 function draw(i){
  if(!document.getElementById('dpCss')){var st0=document.createElement('style');st0.id='dpCss';st0.textContent='@keyframes dpUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}@keyframes dpFade{from{opacity:0}to{opacity:1}}#dpSheet input::-webkit-outer-spin-button,#dpSheet input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}#dpSheet input{-moz-appearance:textfield}#dpSheet button{transition:transform .12s,opacity .2s,background .2s}#dpSheet button:active{transform:scale(.97)}#dpSheet .dpch.on{background:linear-gradient(135deg,#ffd23d,#ff9d3d)!important;color:#1a1033!important;border-color:transparent!important}';document.head.appendChild(st0)}
  var ov=el('div','position:fixed;inset:0;z-index:99990;background:rgba(4,4,18,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;animation:dpFade .2s');
  var c=el('div','width:100%;max-width:460px;max-height:94vh;overflow:auto;background:linear-gradient(180deg,#1d1f4a,#12132f 60%);color:#fff;border-radius:26px 26px 0 0;padding:10px 18px calc(22px + env(safe-area-inset-bottom,0px));font:500 15px system-ui;box-sizing:border-box;box-shadow:0 -10px 40px rgba(0,0,0,.5);border-top:1px solid rgba(255,255,255,.1);animation:dpUp .28s cubic-bezier(.2,.8,.25,1)');c.id='dpSheet';
  ov.appendChild(c);
  function close(){clearInterval(poll);ov.remove()}
  ov.addEventListener('click',function(e){if(e.target===ov)close()});
  c.appendChild(el('div','width:42px;height:4px;border-radius:2px;background:rgba(255,255,255,.22);margin:0 auto 14px'));
  var h=el('div','display:flex;align-items:center;gap:12px;margin-bottom:16px');
  h.appendChild(el('div','width:44px;height:44px;border-radius:14px;background:linear-gradient(135deg,#2aa6e0,#6a5cff);display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 6px 18px rgba(106,92,255,.45)','💎'));
  var ht=el('div','flex:1;min-width:0');ht.appendChild(el('div','font-weight:800;font-size:20px;line-height:1.15','Пополнение'));ht.appendChild(el('div','color:#9a9bd0;font-size:13px;margin-top:2px','1 TON = '+i.rate+' Gram · от '+i.min+' TON'));h.appendChild(ht);
  var x=el('button','width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#cfd0f0;font-size:20px;line-height:1;cursor:pointer;padding:0','×');x.setAttribute('aria-label','Закрыть');x.onclick=close;h.appendChild(x);c.appendChild(h);
  /* сумма */
  var card=el('div','background:#0c0d26;border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:14px 16px;margin-bottom:10px');
  card.appendChild(el('div','color:#9a9bd0;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px','Сумма'));
  var ir=el('div','display:flex;align-items:baseline;gap:8px'),inp=el('input','flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:800 34px system-ui;padding:0');inp.type='number';inp.inputMode='decimal';inp.step='any';inp.min=i.min;inp.value='1';ir.appendChild(inp);ir.appendChild(el('div','font:800 18px system-ui;color:#6fb1fc','TON'));card.appendChild(ir);
  var get=el('div','margin-top:6px;font-weight:700;font-size:15px;color:#ffd23d');card.appendChild(get);c.appendChild(card);
  var chs=el('div','display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px'),chb=[];
  [0.5,1,5,10].forEach(function(v){var q=el('button','padding:11px 0;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.06);color:#fff;font:700 15px system-ui;cursor:pointer',String(v));q.className='dpch';q.onclick=function(){inp.value=v;upd()};chs.appendChild(q);chb.push([q,v])});c.appendChild(chs);
  var pay=el('button','width:100%;padding:16px;border-radius:16px;border:0;font:800 17px system-ui;color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);box-shadow:0 8px 24px rgba(255,157,61,.35);cursor:pointer;margin-bottom:8px','Оплатить в Tonkeeper');
  c.appendChild(pay);pay.style.marginBottom='12px';
  function nano(){var v=parseFloat(String(inp.value).replace(',','.'));return isFinite(v)&&v>0?Math.round(v*1e9):0}
  function ok(){var n=nano();return n>=Math.round(i.min*1e9)}
  function upd(){var n=nano();get.textContent=ok()?('≈ '+(n/1e9*i.rate).toFixed(2).replace('.',',')+' Gram на баланс'):'Минимум — '+i.min+' TON';get.style.color=ok()?'#ffd23d':'#ff9d9d';pay.style.opacity=ok()?1:.45;chb.forEach(function(p){p[0].classList.toggle('on',parseFloat(String(inp.value).replace(',','.'))===p[1])})}
  inp.oninput=upd;upd();
  function url(s){return s+'transfer/'+i.address+'?amount='+nano()+'&text='+encodeURIComponent(i.comment)}
  pay.onclick=function(){if(!ok())return;link(url('https://app.tonkeeper.com/'));wait()};
  /* вручную: свёрнуто */
  var man=el('div','');
  var mh=el('button','width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;background:rgba(106,92,255,.16);border:1px solid rgba(138,128,255,.55);border-radius:16px;color:#fff;font:700 15px system-ui;padding:13px 14px;cursor:pointer','');
  var ml=el('span','display:flex;align-items:center;gap:10px');ml.appendChild(el('span','font-size:20px','✍️'));ml.appendChild(el('span','','Перевести вручную'));mh.appendChild(ml);var ar=el('span','transition:transform .2s;color:#b9b3ff;font-size:16px','▾');mh.appendChild(ar);man.appendChild(mh);
  var mb=el('div','display:none;padding-top:10px');man.appendChild(mb);
  mh.onclick=function(){var o=mb.style.display!=='none';if(!o&&!poll)wait();mb.style.display=o?'none':'block';ar.style.transform=o?'':'rotate(180deg)'};
  function field(lbl,val){var f=el('div','margin-bottom:8px;background:#0c0d26;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:10px 12px');f.appendChild(el('div','color:#9a9bd0;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px',lbl));var r=el('div','display:flex;gap:10px;align-items:center');r.appendChild(el('div','flex:1;min-width:0;word-break:break-all;font:600 13px/1.35 ui-monospace,monospace',val));var k=el('button','border:0;border-radius:10px;padding:9px 12px;background:#34376a;color:#fff;font:700 13px system-ui;cursor:pointer;flex:none','Копировать');k.onclick=function(){copy(val,k)};r.appendChild(k);f.appendChild(r);mb.appendChild(f)}
  field('Адрес',i.address);field('Комментарий',i.comment);
  mb.appendChild(el('div','color:#ffb3b3;background:rgba(255,93,108,.1);border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.4','Комментарий обязателен: по нему мы понимаем, кому зачислить монеты. Без него платёж не засчитается автоматически.'));
  c.appendChild(man);
  var st=el('div','margin-top:12px;color:#9a9bd0;text-align:center;font-size:14px;min-height:18px');c.appendChild(st);
  function wait(){st.textContent='⏳ Ждём платёж…';clearInterval(poll);var t0=Date.now();
   poll=setInterval(function(){if(Date.now()-t0>20*60e3){clearInterval(poll);st.textContent='Платёж пока не найден. Он зачислится сам, как только придёт.';return}
    fetch('/api/rev',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(d){
     if(d&&d.arev>FANUP_SERVER.arev){clearInterval(poll);fetch('/api/state',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(s){if(s.state){try{sessionStorage.setItem('fanup_dep','1')}catch(e){}FANUP_SERVER.raw('playup',JSON.stringify(s.state));location.reload()}})}}).catch(function(){})},4000)}
  /* вкладки «Пополнить / Вывести» */
  var kids=[].slice.call(c.children).slice(2),dv=el('div',''),wv=el('div','display:none');kids.forEach(function(k){dv.appendChild(k)});
  var tabs=el('div','display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#0c0d26;border-radius:14px;padding:4px;margin-bottom:14px');
  function tb(t){var q=el('button','border:0;border-radius:11px;padding:10px;font:700 14px system-ui;cursor:pointer;color:#cfd0f0;background:none',t);return q}
  var t1=tb('Пополнить'),t2=tb('Вывести');tabs.appendChild(t1);tabs.appendChild(t2);
  function sel(w){var a=w===1;dv.style.display=a?'block':'none';wv.style.display=a?'none':'block';[[t1,a],[t2,!a]].forEach(function(p){p[0].style.background=p[1]?'linear-gradient(135deg,#ffd23d,#ff9d3d)':'none';p[0].style.color=p[1]?'#1a1033':'#cfd0f0'});if(!a&&!wv.dataset.b){wv.dataset.b=1;buildWd(wv,i)}}
  t1.onclick=function(){sel(1)};t2.onclick=function(){sel(2)};
  c.appendChild(tabs);c.appendChild(dv);c.appendChild(wv);sel(window.__dpTab===2?2:1);window.__dpTab=1;
  document.body.appendChild(ov);
 }
 /* ===== вывод ===== */
 function buildWd(c,i){
  var bal=(window.S&&S.b)||0,rate=i.rate,minC=100;
  var card=el('div','background:#0c0d26;border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:14px 16px;margin-bottom:10px');
  var top=el('div','display:flex;justify-content:space-between;align-items:center;margin-bottom:6px');top.appendChild(el('div','color:#9a9bd0;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase','Сумма вывода'));
  var all=el('button','border:0;border-radius:9px;padding:5px 10px;background:#34376a;color:#fff;font:700 12px system-ui;cursor:pointer','Всё');top.appendChild(all);card.appendChild(top);
  var ir=el('div','display:flex;align-items:baseline;gap:8px'),inp=el('input','flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:800 34px system-ui;padding:0');inp.type='number';inp.inputMode='decimal';inp.step='any';inp.placeholder='0';ir.appendChild(inp);ir.appendChild(el('div','font:800 18px system-ui;color:#ffd23d','Gram'));card.appendChild(ir);
  var get=el('div','margin-top:6px;font-weight:700;font-size:14px;color:#6fb1fc');card.appendChild(get);
  card.appendChild(el('div','margin-top:4px;font-size:12px;color:#9a9bd0','Доступно: '+(Math.floor(bal)/100).toFixed(2).replace('.',',')+' Gram · минимум 1 Gram'));c.appendChild(card);
  var ac=el('div','background:#0c0d26;border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:12px 16px;margin-bottom:12px');ac.appendChild(el('div','color:#9a9bd0;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px','Адрес TON-кошелька'));
  var ad=el('input','width:100%;box-sizing:border-box;background:none;border:0;outline:0;color:#fff;font:600 14px ui-monospace,monospace;padding:4px 0');ad.placeholder='UQ… или EQ…';ad.autocapitalize='off';ad.spellcheck=false;try{ad.value=localStorage.getItem('fanup_wa')||''}catch(e){}ac.appendChild(ad);c.appendChild(ac);
  var go=el('button','width:100%;padding:16px;border-radius:16px;border:0;font:800 17px system-ui;color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);box-shadow:0 8px 24px rgba(255,157,61,.35);cursor:pointer;margin-bottom:8px','Вывести');c.appendChild(go);
  var msg=el('div','text-align:center;font-size:14px;min-height:20px;margin-bottom:6px;color:#9a9bd0');c.appendChild(msg);
  c.appendChild(el('div','color:#9a9bd0;font-size:12px;line-height:1.45;margin-bottom:12px','Заявки обрабатываются вручную, обычно в течение нескольких часов. Проверь адрес: перевод на неверный адрес вернуть нельзя. Комиссию сети оплачиваем мы.'));
  var hl=el('div','');c.appendChild(hl);
  function coins(){var v=parseFloat(String(inp.value).replace(',','.'));return isFinite(v)?Math.round(v*100):0}
  var okAd=function(a){return /^0:[0-9a-fA-F]{64}$/.test(a)||/^[A-Za-z0-9_-]{48}$/.test(a)};
  function upd(){var n=coins();get.textContent=n>=minC?('≈ '+(n/100/rate).toFixed(3).replace('.',',')+' TON'):'';pend=0;go.textContent='Вывести'}
  var pend=0;inp.oninput=upd;ad.oninput=function(){pend=0;go.textContent='Вывести'};
  all.onclick=function(){inp.value=(Math.floor((window.S&&S.b)||0)/100).toString();upd()};
  go.onclick=function(){var n=coins(),a=ad.value.trim();msg.style.color='#ff9d9d';
   if(n<minC){msg.textContent='Минимум для вывода — 1 Gram';return}if(n>((window.S&&S.b)||0)){msg.textContent='Не хватает Gram';return}if(!okAd(a)){msg.textContent='Проверь адрес кошелька';return}
   if(!pend){pend=1;msg.style.color='#ffd23d';msg.textContent='Проверь адрес ещё раз и нажми «Подтвердить»';go.textContent='Подтвердить: '+(n/100).toFixed(2).replace('.',',')+' Gram';return}
   go.disabled=true;msg.style.color='#9a9bd0';msg.textContent='Отправляем заявку…';
   fetch('/api/withdraw',{method:'POST',headers:FANUP_SERVER.hdr({'Content-Type':'application/json'}),body:JSON.stringify({coins:n,addr:a})}).then(function(r){return r.json().then(function(j){return{s:r.status,j:j}})}).then(function(x){go.disabled=false;pend=0;go.textContent='Вывести';
    if(x.s!==200){msg.style.color='#ff9d9d';msg.textContent=x.j.error||'Ошибка';return}
    try{localStorage.setItem('fanup_wa',a)}catch(e){}try{FANUP_SERVER.apply(x.j.state)}catch(e){}inp.value='';upd();msg.style.color='#3ddc84';msg.textContent='✅ Заявка отправлена. Монеты списаны, ждём выплату';hist()}).catch(function(){go.disabled=false;msg.style.color='#ff9d9d';msg.textContent='Нет связи, попробуй ещё раз'})};
  function hist(){fetch('/api/withdrawals',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(l){if(!l||!l.length){hl.innerHTML='';return}hl.innerHTML='';hl.appendChild(el('div','font-weight:700;margin-bottom:6px','Мои выводы'));
    var S2={pending:['⏳ ждёт выплаты','#ffd23d'],paid:['✅ выплачено','#3ddc84'],rejected:['↩️ отклонён, монеты возвращены','#9a9bd0']};
    l.forEach(function(x){var r=el('div','display:flex;justify-content:space-between;gap:8px;background:#0c0d26;border-radius:12px;padding:10px 12px;margin-bottom:6px;font-size:13px');r.appendChild(el('span','','#'+x.id+' · '+(x.coins/100).toFixed(2).replace('.',',')+' Gram'));var s=S2[x.status]||[x.status,'#9a9bd0'];r.appendChild(el('span','color:'+s[1]+';text-align:right',s[0]));hl.appendChild(r)})}).catch(function(){})}
  hist();upd();
 }

 window.__dpOpen=open;
 if(document.readyState==='complete')setTimeout(init,500);else addEventListener('load',function(){setTimeout(init,500)});
})();
/* ===== ChickyUp: вкладка «Профиль» ===== */
(function(){
 var css=`
#v-prof{padding-bottom:20px}
.pf-hero{position:relative;overflow:hidden;border-radius:26px;padding:22px 16px 18px;text-align:center;background:radial-gradient(120% 90% at 50% 0%,var(--pfc,#6a5cff) 0%,rgba(106,92,255,.18) 45%,rgba(35,38,71,.9) 75%);border:1px solid rgba(255,255,255,.1);margin-bottom:12px}
.pf-hero:before{content:"";position:absolute;inset:-40% -20% auto;height:120%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.08),transparent 30%);animation:pfSpin 12s linear infinite;pointer-events:none}
@keyframes pfSpin{to{transform:rotate(360deg)}}
.pf-av{position:relative;width:96px;height:96px;margin:0 auto;border-radius:50%;padding:4px;background:conic-gradient(var(--pfc,#6a5cff) var(--pfp,0%),rgba(255,255,255,.14) 0)}
.pf-av>.pf-ai{width:100%;height:100%;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,#6a5cff,#2aa6e0);display:flex;align-items:center;justify-content:center;font:800 40px system-ui;color:#fff;border:3px solid #1b1d3b;box-sizing:border-box}
.pf-av img{width:100%;height:100%;object-fit:cover;display:block}
.pf-lvb{position:absolute;left:50%;bottom:-10px;transform:translateX(-50%);white-space:nowrap;background:#1b1d3b;border:1px solid var(--pfc,#6a5cff);color:#fff;font:800 12px system-ui;padding:3px 10px;border-radius:20px;box-shadow:0 4px 12px rgba(0,0,0,.4)}
.pf-nm{font:800 22px/1.2 system-ui;margin-top:18px;word-break:break-word;position:relative}
.pf-sub{color:#b9bbe6;font-size:13px;margin-top:4px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;align-items:center;position:relative}
.pf-chip{background:rgba(0,0,0,.25);border-radius:10px;padding:3px 8px;border:0;color:#d6d7ff;font:600 12px system-ui;cursor:pointer}
.pf-card{background:var(--card,#232647);border:1px solid rgba(255,255,255,.07);border-radius:22px;padding:14px;margin-bottom:12px}
.pf-h{display:flex;justify-content:space-between;align-items:center;margin:0 0 10px;font:800 17px system-ui}
.pf-h small{color:var(--mut,#9aa0c8);font:600 13px system-ui}
.pf-h button{border:0;background:none;color:#a9a2ff;font:700 14px system-ui;cursor:pointer;padding:0}
.pf-bal{display:flex;align-items:center;justify-content:space-between;gap:10px}
.pf-bal b{font:800 30px system-ui;display:block}.pf-bal span{color:var(--mut,#9aa0c8);font-size:13px}
.pf-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.pf-btns button{padding:13px;border-radius:14px;font:800 15px system-ui;cursor:pointer;border:0}
.pf-b1{color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);box-shadow:0 6px 18px rgba(255,157,61,.3)}
.pf-b2{color:#fff;background:rgba(255,255,255,.07)!important;border:1px solid rgba(255,255,255,.14)!important}
.pf-tw{display:flex;justify-content:space-between;margin-top:10px;font-size:12px;color:var(--mut,#9aa0c8)}
.pf-tw i{font-style:normal;color:#fff;font-weight:700}
.pf-bar{height:10px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden;margin:10px 0 6px}
.pf-bar div{height:100%;border-radius:6px;background:linear-gradient(90deg,var(--pfc,#6a5cff),#4fd8ff);box-shadow:0 0 12px var(--pfc,#6a5cff)}
.pf-lvls{display:flex;justify-content:space-between;margin-top:12px}
.pf-lvls div{flex:1;text-align:center;font-size:20px;filter:grayscale(1);opacity:.35}
.pf-lvls div.on{filter:none;opacity:1}.pf-lvls div.cur{transform:scale(1.25)}
.pf-lvls small{display:block;font:600 9px system-ui;color:var(--mut,#9aa0c8);margin-top:2px}
.pf-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
.pf-st{background:rgba(0,0,0,.2);border-radius:14px;padding:10px 8px;text-align:center;min-width:0}
.pf-st b{display:block;font:800 16px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-st span{display:block;color:var(--mut,#9aa0c8);font-size:11px;margin-top:3px}
.pf-best{display:flex;gap:12px;align-items:center;margin-top:10px;padding:12px;border-radius:16px;background:linear-gradient(120deg,rgba(255,210,61,.18),rgba(255,157,61,.05));border:1px solid rgba(255,210,61,.28)}
.pf-best .e{font-size:36px}.pf-best b{display:block;font:800 22px system-ui;color:#ffd23d}.pf-best span{color:#cfd0f0;font-size:12px}
.pf-x{background:rgba(61,220,132,.18);color:#3ddc84;border-radius:8px;padding:2px 7px;font-weight:800;margin-right:6px}
.pf-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid rgba(255,255,255,.06)}
.pf-row:first-of-type{border-top:0}
.pf-row .e{width:36px;height:36px;border-radius:12px;background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center;font-size:19px;flex:none}
.pf-row .m{flex:1;min-width:0}.pf-row .m b{display:block;font:700 14px system-ui}.pf-row .m span{color:var(--mut,#9aa0c8);font-size:12px}
.pf-row .r{text-align:right;font:800 14px system-ui;white-space:nowrap}.pf-row .r span{display:block;color:var(--mut,#9aa0c8);font:600 11px system-ui}
.pf-mini{height:4px;border-radius:2px;background:rgba(255,255,255,.07);margin-top:5px;overflow:hidden}.pf-mini div{height:100%;background:linear-gradient(90deg,#6a5cff,#4fd8ff)}
.pf-g{color:#3ddc84!important}.pf-r{color:#ff5d6c!important}.pf-y{color:#ffd23d!important}
.pf-ach{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
.pf-ach div{aspect-ratio:1;border-radius:14px;background:rgba(0,0,0,.22);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:24px;cursor:pointer;border:1px solid transparent;position:relative}
.pf-ach div.on{background:linear-gradient(160deg,rgba(106,92,255,.35),rgba(79,216,255,.12));border-color:rgba(138,128,255,.5)}
.pf-ach div:not(.on){filter:grayscale(1);opacity:.5}
.pf-inv{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.pf-inv div{background:rgba(0,0,0,.22);border-radius:14px;padding:8px 2px 6px;text-align:center;font:700 12px system-ui;min-width:0}
.pf-inv div>span{display:flex;justify-content:center;align-items:center;height:48px;margin-bottom:4px}
.pf-tabs{display:flex;background:rgba(0,0,0,.25);border-radius:12px;padding:3px;margin-bottom:6px}
.pf-tabs button{flex:1;border:0;background:none;color:var(--mut,#9aa0c8);font:700 13px system-ui;padding:8px;border-radius:9px;cursor:pointer}
.pf-tabs button.on{background:#4a4f94;color:#fff}
.pf-emp{color:var(--mut,#9aa0c8);font-size:13px;text-align:center;padding:14px 0}
.pf-link{width:100%;display:flex;align-items:center;gap:12px;background:var(--card,#232647);border:1px solid rgba(255,255,255,.07);border-radius:16px;padding:13px 14px;margin-bottom:8px;color:#fff;font:700 15px system-ui;cursor:pointer;text-align:left}
.pf-link span{flex:1}.pf-link i{font-style:normal;color:var(--mut,#9aa0c8)}
.pf-sh{position:fixed;inset:0;z-index:99990;background:rgba(4,4,18,.75);backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center}
.pf-sh>div{width:100%;max-width:460px;max-height:80vh;overflow:auto;background:linear-gradient(180deg,#1d1f4a,#12132f);color:#fff;border-radius:24px 24px 0 0;padding:20px 18px calc(24px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font:500 14px/1.5 system-ui;animation:dpUp .25s}
.pf-sh h3{margin:0 0 10px;font:800 20px system-ui}.pf-sh p{margin:0 0 10px;color:#d3d4f2}.pf-sh li{margin-bottom:6px;color:#d3d4f2}
.pf-sh button{width:100%;margin-top:8px;padding:13px;border-radius:14px;border:0;background:#4a4f94;color:#fff;font:800 15px system-ui;cursor:pointer}
`;
 var GM={cases:['📦','Кейсы'],upgrade:['⬆️','Апгрейд'],slots:['🎰','Слоты'],dice:['🎲','Дайсы'],mines:['💣','Мины'],bunny:['🐰','Зайчик'],race:['🏁','Гонка шариков'],battle:['⚔️','Битва кейсов'],rocket:['🚀','Ракета'],jackpot:['🏆','Джекпот'],pvp:['❄️','Ice vs Fire']};
 var LV=[[0,'🐣','Цыплёнок','#8a80ff'],[5000,'🥉','Бронза','#cd7f4a'],[20000,'🥈','Серебро','#b8c4d8'],[100000,'🥇','Золото','#ffc83d'],[500000,'💠','Платина','#4fd8ff'],[2000000,'💎','Алмаз','#5f9bff'],[10000000,'👑','Легенда','#ff5d9c']];
 var ACH=[['🎮','Первая игра','Сыграй 1 игру',function(s){return s.n>=1}],['🏅','Первая победа','Выиграй хотя бы раз',function(s){return s.w>=1}],['🔥','В ударе','Серия из 5 побед подряд',function(s){return (s.bs||0)>=5}],['💯','Сотка','Сыграй 100 игр',function(s){return s.n>=100}],['⚡','Икс десять','Выигрыш ×10 и больше',function(s){return s.xm&&s.xm.x>=10}],
  ['🚀','В космос','Выигрыш ×100 и больше',function(s){return s.xm&&s.xm.x>=100}],['🐋','Хайроллер','Ставка от 100 Gram',function(s){return (s.mb||0)>=10000}],['💰','Оборотистый','Оборот 1 000 Gram',function(s){return s.t>=100000}],['🎁','Коллекционер','10 подарков в инвентаре',function(s,c){return c>=10}],['🌈','Всё попробовал','Сыграй во все 11 режимов',function(s){return Object.keys(s.gm||{}).length>=11}]];
 function el(t,cls,txt){var e=document.createElement(t);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
 function F(n){return (Math.floor(n)/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})}
 function K(n){n=n/100;return n>=1e6?(n/1e6).toFixed(1).replace('.',',')+'M':n>=1e4?(n/1e3).toFixed(1).replace('.',',')+'K':F(n*100)}
 function ago(t){var d=(Date.now()-t)/1000;return d<60?'только что':d<3600?Math.floor(d/60)+' мин назад':d<86400?Math.floor(d/3600)+' ч назад':Math.floor(d/86400)+' дн назад'}
 function dt(t){return new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})}
 function tgU(){try{var u=Telegram.WebApp.initDataUnsafe.user;if(u)return u}catch(e){}return{first_name:'Игрок'}}
 function plural(n,a,b,c){n=Math.abs(n)%100;var m=n%10;return n>10&&n<20?c:m==1?a:m>=2&&m<=4?b:c}
 function sheet(h,html){var o=el('div','pf-sh'),c=el('div');o.appendChild(c);c.appendChild(el('h3','',h));var b=el('div');b.innerHTML=html;c.appendChild(b);var x=el('button','','Понятно');x.onclick=function(){o.remove()};c.appendChild(x);o.onclick=function(e){if(e.target===o)o.remove()};document.body.appendChild(o)}
 var W=null,wTab=0;
 function render(){
  var v=document.getElementById('v-prof');if(!v)return;
  var S0=window.S||{},s=S0.stats||{},u=tgU(),T=s.t||0,n=s.n||0,w=s.w||0,P=s.p||0;
  var li=0;LV.forEach(function(r,i){if(T>=r[0])li=i});var L=LV[li],N=LV[li+1],pct=N?Math.max(2,Math.min(100,(T-L[0])/(N[0]-L[0])*100)):100;
  var sy=window.scrollY;v.innerHTML='';v.style.setProperty('--pfc',L[3]);v.style.setProperty('--pfp',pct+'%');
  /* шапка */
  var h=el('div','pf-hero'),a=el('div','pf-av'),ai=el('div','pf-ai'),ini=(u.first_name||u.username||'?').trim().charAt(0).toUpperCase();
  if(u.photo_url){var im=new Image();im.alt='';im.referrerPolicy='no-referrer';im.onerror=function(){im.remove();ai.textContent=ini};im.src=u.photo_url;ai.appendChild(im)}else ai.textContent=ini;
  a.appendChild(ai);a.appendChild(el('div','pf-lvb',L[1]+' '+L[2]));h.appendChild(a);
  h.appendChild(el('div','pf-nm',[u.first_name,u.last_name].filter(Boolean).join(' ')||'Игрок'));
  var sb=el('div','pf-sub');if(u.username)sb.appendChild(el('span','','@'+u.username));
  if(u.id){var idb=el('button','pf-chip','ID '+u.id+' ⧉');idb.onclick=function(){try{navigator.clipboard.writeText(String(u.id));idb.textContent='Скопировано ✓';setTimeout(function(){idb.textContent='ID '+u.id+' ⧉'},1500)}catch(e){}};sb.appendChild(idb)}
  if(W&&W.since)sb.appendChild(el('span','','· в игре с '+dt(W.since)));h.appendChild(sb);v.appendChild(h);
  /* баланс */
  var bc=el('div','pf-card'),bb=el('div','pf-bal'),bl=el('div');bl.appendChild(el('span','','Баланс'));var bv=el('b');bv.id='pfBal';bv.textContent=F(S0.b||0)+' Gram';bl.appendChild(bv);bb.appendChild(bl);bb.appendChild(el('div','','💎')).style.fontSize='40px';bc.appendChild(bb);
  var bt=el('div','pf-btns'),b1=el('button','pf-b1','＋ Пополнить'),b2=el('button','pf-b2','↑ Вывести');b1.onclick=function(){window.__dpOpen&&__dpOpen(1)};b2.onclick=function(){window.__dpOpen&&__dpOpen(2)};bt.appendChild(b1);bt.appendChild(b2);bc.appendChild(bt);
  if(W){var tw=el('div','pf-tw');tw.innerHTML='<span>Пополнено: <i>'+F(W.sumDep)+'</i></span><span>Выведено: <i>'+F(W.sumWd)+'</i></span>';bc.appendChild(tw)}v.appendChild(bc);
  /* уровень */
  var lc=el('div','pf-card'),lh=el('div','pf-h');lh.appendChild(el('span','','Уровень · '+L[2]));lh.appendChild(el('small','',(li+1)+' / '+LV.length));lc.appendChild(lh);
  var br=el('div','pf-bar'),bi=el('div');bi.style.width=pct+'%';br.appendChild(bi);lc.appendChild(br);
  lc.appendChild(el('div','pf-tw',N?'До «'+N[2]+'» ещё '+F(N[0]-T)+' Gram оборота':'Максимальный уровень — ты легенда!')).style.marginTop='0';
  var lr=el('div','pf-lvls');LV.forEach(function(r,i){var d=el('div',(i<=li?'on':'')+(i==li?' cur':''),r[1]);d.appendChild(el('small','',(function(g){return g>=1000?g/1000+'K':String(g)})(r[0]/100)));lr.appendChild(d)});lc.appendChild(lr);v.appendChild(lc);
  /* статистика */
  var sc=el('div','pf-card'),sh=el('div','pf-h');sh.appendChild(el('span','','📊 Статистика'));sh.appendChild(el('small','',s.f?'с '+dt(s.f):'за всё время'));sc.appendChild(sh);
  var g=el('div','pf-grid'),pr=P-T;
  [[String(n),'игр'],[K(T),'оборот'],[K(P),'выиграно'],[(pr>=0?'+':'−')+K(Math.abs(pr)),'профит',pr>=0?'pf-g':'pf-r'],[n?Math.round(w/n*100)+'%':'—','винрейт'],[s.xm?'×'+String(s.xm.x).replace('.',','):'—','макс. икс','pf-y'],[String(s.cs||0),'серия сейчас'],[String(s.bs||0),'рекорд серии'],[s.mb?K(s.mb):'—','макс. ставка']].forEach(function(x){var d=el('div','pf-st'),b=el('b',x[2]||'',x[0]);d.appendChild(b);d.appendChild(el('span','',x[1]));g.appendChild(d)});sc.appendChild(g);
  var bw=s.bw||{},gm=GM[bw.g]||['🏆',''],be=el('div','pf-best');be.appendChild(el('div','e',gm[0]));var bx=el('div');bx.appendChild(el('span','','Лучший выигрыш'));bx.appendChild(el('b','',bw.v?F(bw.v)+' Gram':'Ещё впереди'));
  if(bw.v){var q=el('span');q.appendChild(el('span','pf-x','×'+String(bw.x).replace('.',',')));q.appendChild(document.createTextNode(gm[1]));bx.appendChild(q)}be.appendChild(bx);sc.appendChild(be);v.appendChild(sc);
  /* по играм */
  var ks=Object.keys(s.gm||{}).filter(function(k){return GM[k]}).sort(function(a,b){return s.gm[b]-s.gm[a]});
  if(ks.length){var gc=el('div','pf-card'),gh=el('div','pf-h');gh.appendChild(el('span','','🎯 По играм'));gh.appendChild(el('small','','любимая: '+GM[ks[0]][1]));gc.appendChild(gh);
   ks.forEach(function(k){var c=s.gm[k],t=(s.gt||{})[k],r=el('div','pf-row');r.appendChild(el('div','e',GM[k][0]));var m=el('div','m');m.appendChild(el('b','',GM[k][1]));m.appendChild(el('span','',c+' '+plural(c,'игра','игры','игр')+' · '+Math.round(c/n*100)+'%'));var mb=el('div','pf-mini'),mi=el('div');mi.style.width=(c/s.gm[ks[0]]*100)+'%';mb.appendChild(mi);m.appendChild(mb);r.appendChild(m);
    var rr=el('div','r');if(t){var d=t[1]-t[0];rr.textContent=(d>=0?'+':'−')+F(Math.abs(d));rr.className='r '+(d>=0?'pf-g':'pf-r');rr.appendChild(el('span','','ставки '+K(t[0])))}else rr.textContent='—';r.appendChild(rr);gc.appendChild(r)});v.appendChild(gc)}
  /* достижения */
  var inv=S0.g||{},ic=0,ivs=0,FX=window.FX,ik=Object.keys(inv).map(Number);ik.forEach(function(k){ic+=inv[k];if(FX)ivs+=FX.cv(k)*inv[k]});
  var got=ACH.filter(function(x){return x[3](s,ic)}).length,ac=el('div','pf-card'),ah=el('div','pf-h');ah.appendChild(el('span','','🏅 Достижения'));ah.appendChild(el('small','',got+' / '+ACH.length));ac.appendChild(ah);
  var ag=el('div','pf-ach');ACH.forEach(function(x){var on=x[3](s,ic),d=el('div',on?'on':'',x[0]);d.title=x[1];d.onclick=function(){sheet(x[0]+' '+x[1],'<p>'+x[2]+'.</p><p>'+(on?'✅ Получено!':'🔒 Пока не получено.')+'</p>')};ag.appendChild(d)});ac.appendChild(ag);v.appendChild(ac);
  /* инвентарь */
  var vc=el('div','pf-card'),vh=el('div','pf-h'),vt=el('span','','🎁 Инвентарь');vh.appendChild(vt);var all=el('button','','Все ›');all.onclick=function(){window.tab('inv')};vh.appendChild(all);vc.appendChild(vh);
  vc.appendChild(el('div','pf-tw',ic+' '+plural(ic,'подарок','подарка','подарков')+' · '+F(ivs)+' Gram')).style.margin='-6px 0 10px';
  if(ic&&FX){var vg=el('div','pf-inv');ik.sort(function(a,b){return FX.cv(b)-FX.cv(a)}).slice(0,4).forEach(function(k){var d=el('div'),sp=el('span');sp.innerHTML=FX.im(k,44);d.appendChild(sp);d.appendChild(document.createTextNode(F(FX.cv(k))+(inv[k]>1?' ×'+inv[k]:'')));vg.appendChild(d)});vc.appendChild(vg)}else vc.appendChild(el('div','pf-emp','Пока пусто — открой кейс!'));v.appendChild(vc);
  /* история */
  var hc=el('div','pf-card'),tb=el('div','pf-tabs'),hb=el('div');[['Последние игры'],['Транзакции']].forEach(function(x,i){var b=el('button',i==wTab?'on':'',x[0]);b.onclick=function(){wTab=i;render()};tb.appendChild(b)});hc.appendChild(tb);hc.appendChild(hb);
  if(wTab==0){var l=s.l||[];if(!l.length)hb.appendChild(el('div','pf-emp','Сыграй во что-нибудь — игры появятся здесь'));
   l.forEach(function(x){var k=GM[x[0]]||['🎮',x[0]],r=el('div','pf-row'),d=x[2]-x[1];r.appendChild(el('div','e',k[0]));var m=el('div','m');m.appendChild(el('b','',k[1]));m.appendChild(el('span','',ago(x[3])+' · ставка '+F(x[1])));r.appendChild(m);var rr=el('div','r '+(d>0?'pf-g':'pf-r'),(d>0?'+':'−')+F(Math.abs(d)));if(x[1]&&x[2])rr.appendChild(el('span','','×'+(Math.round(x[2]/x[1]*100)/100).toString().replace('.',',')));r.appendChild(rr);hb.appendChild(r)})}
  else{if(!W)hb.appendChild(el('div','pf-emp','Загрузка…'));else{var tx=[];(W.dep||[]).forEach(function(d){tx.push({t:d.created,c:d.coins,in:1})});(W.wd||[]).forEach(function(d){tx.push({t:d.created,c:d.coins,st:d.status,id:d.id})});tx.sort(function(a,b){return b.t-a.t});
   if(!tx.length)hb.appendChild(el('div','pf-emp','Пополнений и выводов пока не было'));
   tx.slice(0,12).forEach(function(x){var r=el('div','pf-row');r.appendChild(el('div','e',x.in?'💎':'💸'));var m=el('div','m');m.appendChild(el('b','',x.in?'Пополнение':'Вывод #'+x.id));m.appendChild(el('span','',dt(x.t)));r.appendChild(m);var st={pending:['Ожидает','pf-y'],paid:['Выплачено','pf-g'],rejected:['Отклонено','pf-r']}[x.st]||['',''];var rr=el('div','r '+(x.in?'pf-g':''),(x.in?'+':'−')+F(x.c));if(!x.in)rr.appendChild(el('span',st[1],st[0]));r.appendChild(rr);hb.appendChild(r)})}}
  v.appendChild(hc);
  /* инфо */
  [['🛡️','Честная игра',function(){sheet('🛡️ Честная игра','<p>Все результаты считаются на сервере криптографически стойким генератором случайных чисел. Баланс хранится только на сервере — изменить его из приложения нельзя.</p><p>В «Ракете» точка краша каждого раунда определяется заранее и одинакова для всех игроков; до краша её не видит никто.</p><p>В «Джекпоте» и «Ice vs Fire» ты играешь в общей комнате вместе с другими игроками.</p>')}],
   ['📜','Правила',function(){sheet('📜 Правила','<ul><li>Пополнение — от 0,1 TON на адрес из меню «Пополнить», обязательно с комментарием.</li><li>Вывод — от 1 Gram. Заявки обрабатываются вручную; одновременно можно иметь до 3 заявок.</li><li>Одна учётная запись на человека. Мультиаккаунты и использование ошибок ведут к блокировке.</li><li>Только 18+. Играй ответственно и не ставь больше, чем готов потерять.</li></ul>')}]].forEach(function(x){var b=el('button','pf-link');b.appendChild(el('b','',x[0]));b.appendChild(el('span','',x[1]));b.appendChild(el('i','','›'));b.onclick=x[2];v.appendChild(b)});
  window.scrollTo(0,sy);
 }
 function load(){if(!window.FANUP_SERVER||!FANUP_SERVER.ok)return;fetch('/api/wallet',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.ok?r.json():null}).then(function(d){if(d){W=d;if(on())render()}}).catch(function(){})}
 function on(){var v=document.getElementById('v-prof');return v&&v.classList.contains('on')}
 function init(){
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  var t0=window.tab;window.tab=function(t){var r=t0.apply(this,arguments);if(t==='prof'&&on()){window.scrollTo(0,0);render();load()}return r};
  setInterval(function(){if(!on())return;var b=document.getElementById('pfBal');if(b&&window.S)b.textContent=F(S.b||0)+' Gram'},1500);
 }
 if(document.readyState==='complete')init();else addEventListener('load',init);
})();
