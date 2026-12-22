/* CHICK: баланс на сервере, уровни, бесплатный кейс раз в день и заявки на вывод. Вставляется в конец <body>. */
(function(){
 var D=document;
 var LV=[[1000000,'🥇 Gold','вывод в первую очередь'],[100000,'🥈 Silver','12% от пополнений друзей вместо 10%'],[10000,'🥉 Bronze','ежедневный бонус чуть больше']];
 function S0(){return window.S||{}}
 function fmt(n){return Math.floor(n||0).toLocaleString('ru-RU')}
 function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
 function lvl(n){for(var i=0;i<LV.length;i++)if(n>=LV[i][0])return LV[i][1];return 'Без уровня'}
 var css=el('style','','.ckc{display:flex;justify-content:space-between;align-items:center;width:100%;margin:10px 0;padding:14px 16px;border:0;border-radius:18px;background:linear-gradient(135deg,#7c3aed,#4c1d95);color:#fff;font:700 15px system-ui;text-align:left;cursor:pointer}.cko{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.65);display:flex;align-items:flex-end}.ckb{width:100%;max-height:88vh;overflow:auto;box-sizing:border-box;background:#161426;color:#fff;border-radius:22px 22px 0 0;padding:18px 16px 28px;font:500 14px system-ui}.ckb h3{margin:14px 0 6px}.ckb button,.ckb input{width:100%;box-sizing:border-box;margin-top:8px;padding:13px;border-radius:14px;border:0;font:700 15px system-ui}.ckb button{background:#fbbf24;color:#1a1033}.ckb button:disabled{opacity:.45}.ckb button.x{background:#2a2740;color:#fff}.ckb input{background:#232038;color:#fff}.ckb small{display:block;opacity:.65;margin-top:6px}');
 D.head.appendChild(css);
 function open(){
  var o=el('div','cko'),b=el('div','ckb');o.appendChild(b);o.onclick=function(e){if(e.target===o)o.remove()};
  var bal=el('h2'),lv=el('div'),msg=el('small');
  function draw(){var n=S0().ck||0,left=(S0().ckf||0)+86400000-Date.now();bal.textContent='🐥 '+fmt(n)+' CHICK';lv.textContent='Уровень: '+lvl(n);
   cs.disabled=left>0;cs.textContent=left>0?'Кейс снова через '+Math.ceil(left/3600000)+' ч':'Открыть бесплатный CHICK-кейс';wd.disabled=n<1000}
  b.appendChild(bal);b.appendChild(lv);
  b.appendChild(el('small','','100 CHICK за каждый 1 Gram в ставках и открытии кейсов. CHICK почти ничего не стоит на бирже, это не заработок.'));
  b.appendChild(el('h3','','Уровни'));LV.slice().reverse().forEach(function(l){b.appendChild(el('div','',l[1]+' от '+fmt(l[0])+': '+l[2]))});
  b.appendChild(el('h3','','Кейс раз в день'));b.appendChild(el('small','','50 — 50%, 100 — 30%, 300 — 15%, 1000 — 4,5%, 5000 — 0,5%'));
  var cs=el('button');b.appendChild(cs);
  cs.onclick=function(){cs.disabled=true;FANUP_SERVER.act({a:'ckcase'}).then(function(x){msg.textContent='Выпало '+fmt(x.res.ck)+' CHICK!';draw()}).catch(function(e){msg.textContent=e.message;draw()})};
  b.appendChild(el('h3','','Вывод от 1000 CHICK'));
  var am=el('input');am.type='number';am.inputMode='numeric';am.placeholder='Сколько CHICK';var ad=el('input');ad.placeholder='Адрес TON-кошелька (UQ… или EQ…)';var wd=el('button','','Отправить заявку');
  b.appendChild(am);b.appendChild(ad);b.appendChild(wd);b.appendChild(el('small','','Заявки отправляются вручную.'));b.appendChild(msg);
  wd.onclick=function(){wd.disabled=true;fetch('/api/chick-withdraw',{method:'POST',headers:FANUP_SERVER.hdr({'Content-Type':'application/json'}),body:JSON.stringify({amount:Math.floor(+am.value),addr:ad.value.trim()})}).then(function(r){return r.json()}).then(function(j){if(j.state)FANUP_SERVER.apply(j.state);msg.textContent=j.error||'Заявка принята';draw()}).catch(function(){msg.textContent='Ошибка сети';draw()})};
  var x=el('button','x','Закрыть');x.onclick=function(){o.remove()};b.appendChild(x);
  draw();D.body.appendChild(o);
 }
 function place(){var v=D.getElementById('v-games');if(!v||!window.FANUP_SERVER||!FANUP_SERVER.ok)return;var c=D.getElementById('ckc');
  if(!c){c=el('button','ckc');c.id='ckc';c.type='button';c.onclick=open;v.prepend(c)}
  var t='🐥 CHICK: '+fmt(S0().ck)+' · кейс и вывод  ›';if(c.textContent!==t)c.textContent=t}
 setInterval(place,1000);place();
})();
