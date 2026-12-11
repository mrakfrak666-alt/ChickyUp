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
  var w=document.createElement('div');w.style.cssText='display:flex;gap:6px;align-items:center;min-width:0;flex:0 1 auto';
  bal.parentNode.insertBefore(w,bal);w.appendChild(bal);bal.style.minWidth='0';bal.style.flex='0 1 auto';bal.style.padding='6px 10px';bal.style.gap='6px';
  var b=document.createElement('button');b.id='dpBtn';b.type='button';b.textContent='+';b.setAttribute('aria-label','Пополнить');
  b.style.cssText='width:34px;height:34px;flex:none;border-radius:50%;border:0;font:800 22px/1 system-ui;color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);box-shadow:0 4px 14px rgba(255,157,61,.4);cursor:pointer;padding:0';
  w.appendChild(b);b.onclick=function(){open(1)};
  var pb=el('button','width:36px;height:36px;border-radius:50%;border:2px solid #8a80ff;padding:0;overflow:hidden;background:#1e2150;cursor:pointer;flex:none;box-shadow:0 0 12px rgba(122,92,255,.5)');pb.id='pfBtn';pb.setAttribute('aria-label','Профиль');pb.appendChild(av(32));pb.onclick=profile;w.appendChild(pb);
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

 /* ===== Профиль ===== */
 function tgUser(){try{var u=Telegram.WebApp.initDataUnsafe.user;if(u)return u}catch(e){}return{first_name:'Игрок'}}
 function av(sz){var u=tgUser(),d=el('div','width:'+sz+'px;height:'+sz+'px;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,#6a5cff,#2aa6e0);display:flex;align-items:center;justify-content:center;color:#fff;font:800 '+Math.round(sz*.45)+'px system-ui;flex:none');
  var ini=(u.first_name||u.username||'?').trim().charAt(0).toUpperCase();
  if(u.photo_url){var im=el('img','width:100%;height:100%;object-fit:cover;display:block');im.alt='';im.referrerPolicy='no-referrer';im.onerror=function(){im.remove();d.textContent=ini};im.src=u.photo_url;d.appendChild(im)}else d.textContent=ini;return d}
 var GM={cases:['📦','Кейсы'],upgrade:['⬆️','Апгрейд'],slots:['🎰','Слоты'],dice:['🎲','Дайсы'],mines:['💣','Мины'],bunny:['🐰','Зайчик'],race:['🏁','Гонка шариков'],battle:['⚔️','Битва кейсов'],rocket:['🚀','Ракета'],jackpot:['🏆','Джекпот'],pvp:['❄️','Ice vs Fire']};
 var RK=[[0,'🥚','Новичок'],[5000,'🥉','Бронза'],[20000,'🥈','Серебро'],[100000,'🥇','Золото'],[500000,'💠','Платина'],[2000000,'💎','Алмаз']];
 function F(n){return (Math.floor(n)/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})}
 function profile(){
  var S0=window.S||{},st=S0.stats||{},u=tgUser(),T=st.t||0,n=st.n||0,w=st.w||0;
  var ov=el('div','position:fixed;inset:0;z-index:99990;background:rgba(4,4,18,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;animation:dpFade .2s');
  var c=el('div','width:100%;max-width:460px;height:94vh;overflow:auto;background:linear-gradient(180deg,#1d1f4a,#12132f 60%);color:#fff;border-radius:26px 26px 0 0;padding:10px 16px calc(24px + env(safe-area-inset-bottom,0px));font:500 15px system-ui;box-sizing:border-box;box-shadow:0 -10px 40px rgba(0,0,0,.5);border-top:1px solid rgba(255,255,255,.1);animation:dpUp .28s cubic-bezier(.2,.8,.25,1)');ov.appendChild(c);
  function close(){ov.remove()}ov.addEventListener('click',function(e){if(e.target===ov)close()});
  c.appendChild(el('div','width:42px;height:4px;border-radius:2px;background:rgba(255,255,255,.22);margin:0 auto 12px'));
  var X=el('button','position:absolute;right:14px;top:16px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#cfd0f0;font-size:20px;cursor:pointer;padding:0','×');X.onclick=close;
  var card=el('div','background:linear-gradient(160deg,rgba(106,92,255,.28),rgba(42,166,224,.12));border:1px solid rgba(255,255,255,.1);border-radius:22px;padding:16px;margin-bottom:12px');
  var hd=el('div','display:flex;align-items:center;gap:14px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,.1)');
  var ring=el('div','padding:3px;border-radius:50%;background:linear-gradient(135deg,#ffd23d,#ff5d9c,#6a5cff);flex:none');ring.appendChild(av(68));hd.appendChild(ring);
  var nm=el('div','min-width:0;flex:1');nm.appendChild(el('div','font:800 20px/1.2 system-ui;word-break:break-word',[u.first_name,u.last_name].filter(Boolean).join(' ')||'Игрок'));
  if(u.username)nm.appendChild(el('div','color:#9a9bd0;font-size:14px;margin-top:2px','@'+u.username));hd.appendChild(nm);card.appendChild(hd);
  var bl=el('div','text-align:center;padding:14px 0 12px');bl.appendChild(el('div','color:#9a9bd0;font-size:13px','Баланс'));
  var bv=el('div','font:800 38px system-ui;margin-top:2px');bv.appendChild(el('span','','💎 '));bv.appendChild(el('span','',F(S0.b||0)));bv.appendChild(el('span','font:700 16px system-ui;color:#ffd23d;margin-left:6px','Gram'));bl.appendChild(bv);card.appendChild(bl);
  var br=el('div','display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px');
  var b1=el('button','padding:14px;border-radius:14px;border:0;font:800 16px system-ui;color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);cursor:pointer','Пополнить'),b2=el('button','padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;font:800 16px system-ui;cursor:pointer','Вывести');
  b1.onclick=function(){close();open(1)};b2.onclick=function(){close();open(2)};br.appendChild(b1);br.appendChild(b2);card.appendChild(br);
  var lv=0;RK.forEach(function(r,i){if(T>=r[0])lv=i});var cur=RK[lv],nx=RK[lv+1],pr=el('div','display:flex;gap:12px;align-items:center;background:rgba(0,0,0,.22);border-radius:16px;padding:12px');
  pr.appendChild(el('div','font-size:30px;width:44px;text-align:center',cur[1]));var pc=el('div','flex:1;min-width:0');
  var l1=el('div','display:flex;justify-content:space-between;gap:8px;font-weight:700;font-size:14px');l1.appendChild(el('span','',cur[2]+(nx?' → '+nx[2]:' · максимум')));if(nx)l1.appendChild(el('span','color:#9a9bd0;font-weight:600;font-size:12px','ещё '+F(nx[0]-T)));pc.appendChild(l1);
  var bar=el('div','height:8px;border-radius:4px;background:rgba(255,255,255,.1);margin-top:8px;overflow:hidden'),pct=nx?Math.max(4,Math.min(100,(T-cur[0])/(nx[0]-cur[0])*100)):100;bar.appendChild(el('div','height:100%;width:'+pct+'%;border-radius:4px;background:linear-gradient(90deg,#6a5cff,#2aa6e0)'));pc.appendChild(bar);pr.appendChild(pc);card.appendChild(pr);c.appendChild(card);
  /* инвентарь */
  var g=S0.g||{},ks=Object.keys(g).map(Number),cnt=0,val=0,FX=window.FX;ks.forEach(function(k){cnt+=g[k];if(FX)val+=FX.cv(k)*g[k]});
  var inv=el('div','background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:14px;margin-bottom:12px');
  var ih=el('div','display:flex;justify-content:space-between;align-items:center;margin-bottom:10px');var it=el('div','');it.appendChild(el('div','font:800 18px system-ui','🎁 Инвентарь'));it.appendChild(el('div','color:#9a9bd0;font-size:13px;margin-top:2px',cnt+' '+(cnt%10==1&&cnt%100!=11?'подарок':(cnt%10>=2&&cnt%10<=4&&(cnt%100<10||cnt%100>=20))?'подарка':'подарков')+' · '+F(val)+' Gram'));ih.appendChild(it);
  var all=el('button','border:0;background:none;color:#a9a2ff;font:700 14px system-ui;cursor:pointer','Все ›');all.onclick=function(){close();try{window.tab('inv')}catch(e){}};ih.appendChild(all);inv.appendChild(ih);
  if(cnt&&FX){var row=el('div','display:flex;gap:8px;overflow:hidden');ks.sort(function(a,b){return FX.cv(b)-FX.cv(a)}).slice(0,3).forEach(function(k){var t=el('div','flex:1;min-width:0;background:rgba(0,0,0,.25);border-radius:14px;padding:8px 4px;text-align:center');var ic=el('div','display:flex;justify-content:center;height:56px;align-items:center');ic.innerHTML=FX.im(k,52);t.appendChild(ic);t.appendChild(el('div','font:700 13px system-ui;margin-top:4px',F(FX.cv(k))));row.appendChild(t)});inv.appendChild(row)}
  else inv.appendChild(el('div','color:#9a9bd0;font-size:14px','Пока пусто — открой кейс!'));c.appendChild(inv);
  /* статистика */
  c.appendChild(el('div','font:800 20px system-ui;margin:6px 2px 10px','Моя статистика'));
  var bw=st.bw||{},gm=bw.g&&GM[bw.g]?GM[bw.g]:['🏆',''];
  var best=el('div','display:flex;align-items:center;gap:14px;background:linear-gradient(160deg,rgba(255,210,61,.16),rgba(255,157,61,.06));border:1px solid rgba(255,210,61,.3);border-radius:20px;padding:14px;margin-bottom:10px');
  best.appendChild(el('div','font-size:44px',gm[0]));var bc=el('div','');bc.appendChild(el('div','color:#cfd0f0;font-size:13px','Лучший выигрыш'));bc.appendChild(el('div','font:800 28px system-ui;color:#ffd23d',bw.v?F(bw.v)+' Gram':'—'));
  if(bw.v){var sub=el('div','margin-top:2px;font-size:13px;color:#9a9bd0');sub.appendChild(el('span','background:rgba(61,220,132,.18);color:#3ddc84;border-radius:8px;padding:2px 7px;font-weight:700;margin-right:6px','×'+String(bw.x).replace('.',',')));sub.appendChild(document.createTextNode(gm[1]));bc.appendChild(sub)}best.appendChild(bc);c.appendChild(best);
  var fav=null,fc=0;Object.keys(st.gm||{}).forEach(function(k){if(st.gm[k]>fc){fc=st.gm[k];fav=k}});
  function box(t,v,s){var b=el('div','background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:12px 14px');b.appendChild(el('div','color:#9a9bd0;font-size:13px',t));b.appendChild(el('div','font:800 22px system-ui;margin-top:4px',v));if(s)b.appendChild(el('div','color:#9a9bd0;font-size:12px;margin-top:2px',s));return b}
  var gr=el('div','display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px');
  gr.appendChild(box('Оборот',F(T)+' Gram'));gr.appendChild(box('Игр сыграно',String(n)));
  gr.appendChild(box('Выигрышей',String(w),n?Math.round(w/n*100)+' % игр':'—'));
  gr.appendChild(box('Любимая игра',fav?GM[fav][0]+' '+GM[fav][1]:'—',fav?Math.round(fc/n*100)+' % игр':''));c.appendChild(gr);
  var id=el('div','text-align:center;color:#6c6da0;font-size:12px;margin-top:6px','ID: '+(u.id||'—'));c.appendChild(id);
  ov.appendChild(X);X.style.position='absolute';c.style.position='relative';c.insertBefore(X,c.firstChild);X.style.top='12px';
  document.body.appendChild(ov);
 }
 if(document.readyState==='complete')setTimeout(init,500);else addEventListener('load',function(){setTimeout(init,500)});
})();
