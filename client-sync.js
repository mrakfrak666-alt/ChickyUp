/* fanUP: синхронизация сохранения с сервером. Вставляется сервером в начало <head> игры. */
(function(){
 var KEY='playup',tg=window.Telegram&&Telegram.WebApp,init=(tg&&tg.initData)||'';
 try{tg&&tg.ready&&tg.ready();tg&&tg.expand&&tg.expand()}catch(e){}
 var q=new URLSearchParams(location.search),dev=q.get('dev');
 function hdr(x){x=x||{};if(init)x['X-Init-Data']=init;else if(dev)x['X-Dev-User']=dev;return x}
 window.FANUP_SERVER={ok:false,banned:false,hdr:hdr,arev:0};
 var st=Storage.prototype.setItem,t=null,last=null;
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
 /* бан */
 setInterval(function(){if(FANUP_SERVER.banned&&!document.getElementById('fanup-ban')){var d=document.createElement('div');d.id='fanup-ban';d.style.cssText='position:fixed;inset:0;z-index:99999;background:#0b0b1f;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font:600 18px system-ui;padding:30px';d.textContent='Доступ к игре закрыт';document.body.appendChild(d)}},1000);
})();
