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
  b.style.cssText='width:38px;height:38px;border-radius:50%;border:0;font:800 24px/1 system-ui;color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);box-shadow:0 4px 14px rgba(255,157,61,.4);cursor:pointer;padding:0';
  w.appendChild(b);b.onclick=open;
  try{if(sessionStorage.getItem('fanup_dep')){sessionStorage.removeItem('fanup_dep');note('💎 Пополнение получено')}}catch(e){}
 }
 function note(t){var d=document.createElement('div');d.textContent=t;d.style.cssText='position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:100000;background:#1fbf75;color:#fff;font:700 15px system-ui;padding:10px 18px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.4)';document.body.appendChild(d);setTimeout(function(){d.remove()},4000)}
 function el(t,css,txt){var e=document.createElement(t);if(css)e.style.cssText=css;if(txt!=null)e.textContent=txt;return e}
 function copy(txt,btn){var ok=function(){var o=btn.textContent;btn.textContent='Скопировано';setTimeout(function(){btn.textContent=o},1200)};try{navigator.clipboard.writeText(txt).then(ok,function(){fb()})}catch(e){fb()}function fb(){var t=el('textarea','position:fixed;opacity:0');t.value=txt;document.body.appendChild(t);t.select();try{document.execCommand('copy');ok()}catch(e){}t.remove()}}
 function link(u){var tg=window.Telegram&&Telegram.WebApp;try{if(tg&&tg.openLink&&/^https/.test(u)){tg.openLink(u);return}}catch(e){}if(!window.open(u,'_blank'))location.href=u}
 var poll=null;
 function open(){
  fetch('/api/deposit/info',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(i){if(!i.address)throw 0;draw(i)}).catch(function(){note('Не удалось открыть пополнение')});
 }
 function draw(i){
  var ov=el('div','position:fixed;inset:0;z-index:99990;background:rgba(5,5,20,.82);display:flex;align-items:flex-end;justify-content:center');
  var c=el('div','width:100%;max-width:460px;max-height:92vh;overflow:auto;background:#15173a;color:#fff;border-radius:22px 22px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom,0px));font:500 15px system-ui;box-sizing:border-box');
  ov.appendChild(c);
  function close(){clearInterval(poll);ov.remove()}
  ov.addEventListener('click',function(e){if(e.target===ov)close()});
  var h=el('div','display:flex;justify-content:space-between;align-items:center;margin-bottom:12px');
  h.appendChild(el('div','font-weight:800;font-size:20px','Пополнение в TON'));var x=el('button','background:none;border:0;color:#9a9bd0;font-size:26px;cursor:pointer','×');x.onclick=close;h.appendChild(x);c.appendChild(h);
  c.appendChild(el('div','color:#9a9bd0;margin-bottom:12px','Курс: 1 TON = '+i.rate+' Gram. Минимум: '+i.min+' TON. Монеты приходят на баланс сами, обычно за 10–30 секунд.'));
  var row=el('div','display:flex;gap:8px;margin-bottom:10px'),inp=el('input','flex:1;min-width:0;padding:12px;border-radius:12px;border:1px solid #34376a;background:#0e1030;color:#fff;font:700 18px system-ui');inp.type='number';inp.inputMode='decimal';inp.step='any';inp.min=i.min;inp.value='1';row.appendChild(inp);
  [0.5,1,5,10].forEach(function(v){var q=el('button','padding:0 12px;border-radius:12px;border:1px solid #34376a;background:#1e2150;color:#fff;font-weight:700;cursor:pointer',String(v));q.onclick=function(){inp.value=v;upd()};row.appendChild(q)});
  c.appendChild(row);
  var get=el('div','margin-bottom:12px;font-weight:700;color:#ffd23d');c.appendChild(get);
  var pay=el('button','width:100%;padding:14px;border-radius:14px;border:0;font:800 16px system-ui;color:#1a1033;background:linear-gradient(135deg,#ffd23d,#ff9d3d);cursor:pointer;margin-bottom:8px','Оплатить в Tonkeeper');
  var pay2=el('button','width:100%;padding:12px;border-radius:14px;border:1px solid #34376a;background:#1e2150;color:#fff;font:700 15px system-ui;cursor:pointer;margin-bottom:14px','Другой кошелёк (ton://)');
  c.appendChild(pay);c.appendChild(pay2);
  function nano(){var v=parseFloat(String(inp.value).replace(',','.'));return isFinite(v)&&v>0?Math.round(v*1e9):0}
  function ok(){var n=nano();return n>=Math.round(i.min*1e9)}
  function upd(){var n=nano();get.textContent=ok()?('Получишь: '+(n/1e9*i.rate).toFixed(2).replace('.',',')+' Gram'):'Минимальная сумма — '+i.min+' TON';pay.style.opacity=pay2.style.opacity=ok()?1:.5}
  inp.oninput=upd;upd();
  function url(s){return s+'transfer/'+i.address+'?amount='+nano()+'&text='+encodeURIComponent(i.comment)}
  pay.onclick=function(){if(!ok())return;link(url('https://app.tonkeeper.com/'));wait()};
  pay2.onclick=function(){if(!ok())return;location.href=url('ton://');wait()};
  c.appendChild(el('div','font-weight:700;margin-bottom:6px','Или переведи вручную'));
  function field(lbl,val){var f=el('div','display:flex;gap:8px;align-items:center;margin-bottom:8px;background:#0e1030;border-radius:12px;padding:10px');var t=el('div','flex:1;min-width:0;word-break:break-all;font:600 13px ui-monospace,monospace',val);var k=el('button','border:0;border-radius:10px;padding:8px 10px;background:#34376a;color:#fff;font-weight:700;cursor:pointer','Копировать');k.onclick=function(){copy(val,k)};f.appendChild(el('div','color:#9a9bd0;font-size:12px;width:78px',lbl));f.appendChild(t);f.appendChild(k);c.appendChild(f)}
  field('Адрес',i.address);field('Комментарий',i.comment);
  c.appendChild(el('div','color:#ff9d9d;font-size:13px;margin-top:4px','Комментарий обязателен: по нему мы понимаем, кому зачислить монеты. Без него платёж не засчитается автоматически.'));
  var st=el('div','margin-top:12px;color:#9a9bd0;text-align:center');c.appendChild(st);
  function wait(){st.textContent='⏳ Ждём платёж…';clearInterval(poll);var t0=Date.now();
   poll=setInterval(function(){if(Date.now()-t0>20*60e3){clearInterval(poll);st.textContent='Платёж пока не найден. Он зачислится сам, как только придёт.';return}
    fetch('/api/rev',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(d){
     if(d&&d.arev>FANUP_SERVER.arev){clearInterval(poll);fetch('/api/state',{headers:FANUP_SERVER.hdr()}).then(function(r){return r.json()}).then(function(s){if(s.state){try{sessionStorage.setItem('fanup_dep','1')}catch(e){}FANUP_SERVER.raw('playup',JSON.stringify(s.state));location.reload()}})}}).catch(function(){})},4000)}
  document.body.appendChild(ov);
 }
 if(document.readyState==='complete')setTimeout(init,500);else addEventListener('load',function(){setTimeout(init,500)});
})();
