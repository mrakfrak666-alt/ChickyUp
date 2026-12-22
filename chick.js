/* CHICK: баланс на сервере, уровни, бесплатный кейс раз в день и заявки на вывод. Вставляется в конец <body>. */
(function(){
 var D=document,MIN=1000,tabNow='case',said='';
 var LV=[[10000,'🥉','Bronze','Ежедневный бонус +0,01 Gram'],[100000,'🥈','Silver','12% с пополнений друзей вместо 10%'],[1000000,'🥇','Gold','Ваши заявки CHICK идут первыми']];
 var PR=[[50,'50%'],[100,'30%'],[300,'15%'],[1000,'4,5%'],[5000,'0,5%']];
 function S0(){return window.S||{}}
 function f(n){return Math.floor(n||0).toLocaleString('ru-RU')}
 function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
 function add(p){for(var i=1;i<arguments.length;i++)p.appendChild(arguments[i]);return p}
 function next(n){for(var i=0;i<LV.length;i++)if(n<LV[i][0])return LV[i];return null}
 function cur(n){var r=null;LV.forEach(function(l){if(n>=l[0])r=l});return r}
 function bar(v,max){var b=el('div','ck-bar'),i=el('i');i.style.width=Math.min(100,v/max*100)+'%';return add(b,i)}
 var css=el('style','',[
  '.ckc{display:flex;gap:12px;align-items:center;width:100%;margin:10px 0;padding:14px;border:0;border-radius:20px;background:linear-gradient(135deg,#7c3aed,#4c1d95);color:#fff;font:500 13px system-ui;text-align:left;cursor:pointer}',
  '.ckc .e{font-size:34px}.ckc .t{flex:1}.ckc b{display:block;font-size:18px}.ckc em{font-style:normal;background:#fbbf24;color:#1a1033;border-radius:12px;padding:8px 12px;font-weight:800}',
  '.cko{position:fixed;inset:0;z-index:9000;background:#100e1d;color:#fff;overflow:auto;font:500 15px/1.35 system-ui}',
  '.ckb{max-width:520px;margin:0 auto;padding:14px 16px 40px}',
  '.ck-top{display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:18px}.ck-x{border:0;background:#26223f;color:#fff;border-radius:50%;width:38px;height:38px;flex:none;padding:0;margin:0;display:flex;align-items:center;justify-content:center;font:400 22px/1 system-ui}',
  '.ck-hero,.ck-card{border-radius:22px;padding:18px;margin-top:12px;background:#1c1932}.ck-hero{background:linear-gradient(135deg,#7c3aed,#3b1681);text-align:center}',
  '.ck-hero b{display:block;font-size:40px;font-weight:900}.ck-card small,.ck-hero small{display:block;opacity:.75;font-size:13px}',
  '.ck-bar{height:10px;border-radius:5px;background:rgba(255,255,255,.18);overflow:hidden;margin:10px 0 6px}.ck-bar i{display:block;height:100%;background:#fbbf24}',
  '.ck-tabs{display:flex;gap:6px;margin-top:14px;background:#1c1932;padding:5px;border-radius:16px}.ck-tabs button{flex:1;border:0;background:none;color:#aaa6c8;font:700 14px system-ui;padding:11px 0;border-radius:12px}.ck-tabs button.on{background:#fbbf24;color:#1a1033}',
  '.ck-go{width:100%;box-sizing:border-box;border:0;border-radius:16px;padding:16px;margin-top:14px;font:800 17px system-ui;background:#fbbf24;color:#1a1033}.ck-go:disabled{background:#2d2949;color:#8c88aa}',
  '.ck-chest{font-size:84px;text-align:center}.ck-chest.shake{animation:ckS .25s linear infinite}@keyframes ckS{25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}',
  '.ck-win{text-align:center;font-size:22px;font-weight:900;color:#fbbf24;min-height:28px}',
  '.ck-row{display:flex;gap:12px;align-items:center;padding:11px 0;border-top:1px solid #2d2949}.ck-row:first-of-type{border:0}.ck-row .i{font-size:26px;width:34px;text-align:center}.ck-row .t{flex:1}.ck-row.on{color:#fbbf24}',
  '.ck-in{width:100%;box-sizing:border-box;border:2px solid #2d2949;background:#100e1d;color:#fff;border-radius:14px;padding:14px;font:600 16px system-ui;margin-top:6px}.ck-lbl{display:block;margin-top:12px;font-weight:700}',
  '.ck-all{border:0;background:none;color:#fbbf24;font:700 14px system-ui;padding:8px 0}'].join(''));
 D.head.appendChild(css);
 function card(){var c=el('div','ck-card');for(var i=0;i<arguments.length;i++)c.appendChild(arguments[i]);return c}
 function row(i,title,sub,on){var r=el('div','ck-row'+(on?' on':'')),t=el('div','t');add(t,el('div','',title),el('small','',sub));return add(r,el('div','i',i),t)}
 function open(){
  if(D.querySelector('.cko'))return;
  var o=el('div','cko'),b=el('div','ckb');add(o,b);D.body.appendChild(o);said='';tabNow='case';
  function left(){return (S0().ckf||0)+86400000-Date.now()}
  function draw(){
   var n=S0().ck||0,c=cur(n),nx=next(n);b.innerHTML='';
   var x=el('button','ck-x','×');x.onclick=function(){o.remove()};add(b,add(el('div','ck-top'),el('span','','🐥 Мои CHICK'),x));
   var h=el('div','ck-hero');add(h,el('small','',c?c[1]+' Уровень '+c[2]:'Пока без уровня'),el('b','',f(n)),el('small','','CHICK на счёте'));
   if(nx)add(h,bar(n,nx[0]),el('small','','Ещё '+f(nx[0]-n)+' до '+nx[1]+' '+nx[2]));else add(h,el('small','','Максимальный уровень'));add(b,h);
   var tb=el('div','ck-tabs');[['case','🎁 Кейс'],['earn','➕ Как получить'],['out','📤 Вывести']].forEach(function(t){var q=el('button',t[0]===tabNow?'on':'',t[1]);q.onclick=function(){tabNow=t[0];said='';draw()};add(tb,q)});add(b,tb);
   if(tabNow==='case')tabCase();else if(tabNow==='earn')tabEarn();else tabOut(n);
  }
  function tabCase(){
   var ch=el('div','ck-chest','🎁'),win=el('div','ck-win',said),go=el('button','ck-go');
   var ms=left();go.disabled=ms>0;go.textContent=ms>0?'Следующий через '+Math.floor(ms/3600000)+' ч '+Math.floor(ms%3600000/60000)+' мин':'Открыть бесплатно';
   go.onclick=function(){go.disabled=true;ch.classList.add('shake');win.textContent='';
    FANUP_SERVER.act({a:'ckcase'},{defer:1}).then(function(r){setTimeout(function(){r.commit();said='+'+f(r.res.ck)+' CHICK!';draw()},1200)}).catch(function(e){said=e.message;draw()})};
   add(b,card(ch,win,go,el('small','','1 бесплатный кейс каждые 24 часа')));
   var t=card(el('b','','Что может выпасть'));PR.forEach(function(p){add(t,row('🐥',f(p[0])+' CHICK','Шанс '+p[1]))});add(b,t);
  }
  function tabEarn(){
   add(b,card(row('🎮','Играйте','1 Gram ставки = 100 CHICK'),row('📦','Открывайте кейсы','Кейс за 5 Gram = 500 CHICK'),row('🎁','Бесплатный кейс','Раз в день, от 50 до 5 000 CHICK')));
   var n=S0().ck||0,t=card(el('b','','Уровни: CHICK тратить не нужно'));LV.forEach(function(l){add(t,row(l[1],l[2]+' · от '+f(l[0]),l[3],n>=l[0]))});add(b,t);
   add(b,card(el('small','','CHICK почти ничего не стоит на бирже. Это бонус в игре, а не заработок.')));
  }
  function tabOut(n){
   var c=el('div','ck-card');
   if(n<MIN)add(c,el('b','','Вывод открывается с '+f(MIN)+' CHICK'),bar(n,MIN),el('small','','Осталось набрать '+f(MIN-n)));
   var am=el('input','ck-in'),ad=el('input','ck-in'),all=el('button','ck-all','Вывести всё'),go=el('button','ck-go','Отправить заявку'),win=el('div','ck-win',said);
   am.type='number';am.inputMode='numeric';am.placeholder='Минимум '+f(MIN);ad.placeholder='UQ… или EQ…';all.onclick=function(){am.value=n;chk()};
   function chk(){var v=Math.floor(+am.value);go.disabled=!(v>=MIN&&v<=n&&/^[UE]Q[A-Za-z0-9_-]{46}$/.test(ad.value.trim()))}am.oninput=ad.oninput=chk;chk();
   go.onclick=function(){go.disabled=true;fetch('/api/chick-withdraw',{method:'POST',headers:FANUP_SERVER.hdr({'Content-Type':'application/json'}),body:JSON.stringify({amount:Math.floor(+am.value),addr:ad.value.trim()})}).then(function(r){return r.json()}).then(function(j){if(j.state)FANUP_SERVER.apply(j.state);said=j.error==='rate'?'Слишком часто, подождите минуту':j.error||'✅ Заявка принята';draw()}).catch(function(){said='Нет связи, попробуйте ещё раз';draw()})};
   add(c,el('label','ck-lbl','1. Сколько CHICK'),am,all,el('label','ck-lbl','2. Адрес вашего TON-кошелька'),ad,el('small','','Скопируйте в кошельке кнопкой «Получить»'),go,win,el('small','','Отправляем вручную, не мгновенно.'));add(b,c);
  }
  draw();
 }
 function place(){var v=D.getElementById('v-games');if(!v||!window.FANUP_SERVER||!FANUP_SERVER.ok)return;var c=D.getElementById('ckc');
  if(!c){c=el('button','ckc');c.id='ckc';c.type='button';c.onclick=open;v.prepend(c)}
  var ready=(S0().ckf||0)+86400000<Date.now(),k=(S0().ck||0)+':'+ready;if(c.dataset.k===k)return;c.dataset.k=k;c.innerHTML='';
  var t=el('span','t');add(t,el('b','',f(S0().ck)+' CHICK'),el('span','',ready?'Бесплатный кейс готов!':'Кейс, уровни и вывод'));add(c,el('span','e','🐥'),t,el('em','',ready?'Открыть':'Зайти'))}
 setInterval(place,1000);place();
})();
