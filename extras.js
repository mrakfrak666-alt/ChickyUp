/* ChickyUp: бесплатный кейс за друзей, меню пополнения с бонусами, верх профиля */
(function(){
var D=document;
function $q(s,r){return (r||D).querySelector(s)}
function el(t,c,txt){var e=D.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e}
function H(){return window.FANUP_SERVER&&FANUP_SERVER.hdr?FANUP_SERVER.hdr():{}}
function api(u,o){o=o||{};o.headers=Object.assign(H(),o.headers||{});return fetch(u,o).then(function(r){return r.json().then(function(j){if(!r.ok)throw j;return j})})}
function F(c){return (Math.floor(c||0)/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})}
function F2(c){var v=(c||0)/100;return v%1?v.toLocaleString('ru-RU',{maximumFractionDigits:2}):String(v)}
var GEM='<svg class="xg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#3d8bff"/><path d="M7.2 9.4l2-2.6h5.6l2 2.6L12 17.4z" fill="#fff"/><path d="M7.2 9.4h9.6M12 17.4L9.6 9.4 11 6.8M12 17.4l2.4-8L13 6.8" fill="none" stroke="#3d8bff" stroke-width=".9"/></svg>';
function img(k,s){try{return window.FX&&FX.im?FX.im(k,s):''}catch(e){return ''}}
function tgLink(u){var w=window.Telegram&&Telegram.WebApp;try{if(w&&w.openTelegramLink&&/^https:\/\/t\.me\//.test(u)){w.openTelegramLink(u);return}}catch(e){}window.open(u,'_blank')}
function share(link,text){tgLink('https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(text))}
function copy(t,b){var done=function(){if(!b)return;var o=b.innerHTML;b.innerHTML='✓';setTimeout(function(){b.innerHTML=o},1200)};try{navigator.clipboard.writeText(t).then(done,fb)}catch(e){fb()}function fb(){var x=el('textarea');x.value=t;x.style.cssText='position:fixed;opacity:0';D.body.appendChild(x);x.select();try{D.execCommand('copy');done()}catch(e){}x.remove()}}
var IC={
 share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
 copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
 link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
 box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></svg>',
 star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.8 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z"/></svg>',
 search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>',
 hist:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 4v4h4M12 8v4.5l3 2"/></svg>',
 users:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.4"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 19c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6zM15.8 19c0-1.9-.6-3.6-1.7-4.8.9-.5 1.9-.7 2.9-.7 2.8 0 4.5 2 4.5 5.5z"/></svg>',
 dollar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3v18M16.5 7.5c-.7-1.4-2.3-2.2-4.5-2.2-2.6 0-4.4 1.3-4.4 3.2 0 4.4 9.2 2.4 9.2 7 0 2-1.9 3.4-4.8 3.4-2.3 0-4-.9-4.8-2.5"/></svg>',
 up:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12l6-6 6 6M6 18l6-6 6 6"/></svg>',
 gift:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9.5A1.5 1.5 0 0 1 4.5 8h15A1.5 1.5 0 0 1 21 9.5V12H3zM4 13h7.2v8H5.5A1.5 1.5 0 0 1 4 19.5zM12.8 13H20v6.5a1.5 1.5 0 0 1-1.5 1.5h-5.7zM11.2 8V12h1.6V8z"/><path d="M12 7.6C10.4 4 6.6 3.6 6.6 5.8 6.6 7.4 9 7.9 12 7.9zm0 0c1.6-3.6 5.4-4 5.4-1.8 0 1.6-2.4 2.1-5.4 2.1z"/></svg>',
 arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
 ne:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>'
};
function ic(k,c){var s=el('span','xi'+(c?' '+c:''));s.innerHTML=IC[k];return s}

/* ---------- стили ---------- */
var CSS2='.gpk-s{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);margin:6px 2px 8px}\nhtml body .gpk-bn{display:flex!important;align-items:center;gap:10px;width:100%;background:linear-gradient(110deg,rgba(255,204,0,.14),transparent 70%),var(--card2)!important;border:1px solid rgba(255,204,0,.3)!important;border-radius:20px!important;padding:8px 12px 8px 8px!important;margin-bottom:8px;color:#fff!important;text-align:left}\n.gpk-bn .im{width:44px;height:44px;display:flex;align-items:center;justify-content:center;flex:none}.gpk-bn .im img,.gpk-bn .im .nfw{width:40px!important;height:40px!important}\n.gpk-bn .t{flex:1;min-width:0}.gpk-bn .t b{display:flex;align-items:center;gap:5px;font-size:16px}.gpk-bn .t small{display:block;color:var(--mut);font-size:12px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.gpk-bn em{font-style:normal;background:var(--ac);color:#171200;border-radius:999px;padding:7px 14px;font-weight:800;font-size:13px}\n\n.lbw{display:grid;gap:8px;margin:12px 0 4px}\n.lbc{display:flex;gap:12px;align-items:center;background:linear-gradient(110deg,rgba(255,204,0,.12),transparent 70%),var(--card);border:1px solid rgba(255,204,0,.25);border-radius:24px;padding:10px 14px 12px 10px}\n.lbc .im{width:64px;height:64px;flex:none;display:flex;align-items:center;justify-content:center}\n.lbc .m{flex:1;min-width:0}.lbc small{color:var(--ac-tx,#ffcc00);font-size:12px;font-weight:700}\n.lbc b{display:flex;align-items:center;gap:5px;font-size:17px;font-weight:700;margin:2px 0 7px;white-space:nowrap;overflow:hidden}.lbc b i{font-style:normal;color:var(--mut);font-size:13px;font-weight:600}\n.lbc .bar{height:7px;border-radius:9px;background:var(--card3);overflow:hidden}.lbc .bar i{display:block;height:100%;border-radius:9px;background:var(--ac,#ffcc00)}\n.lbc span{display:block;color:var(--mut);font-size:12px;margin-top:6px}\n.dpm-b small.dpm-x{color:#ffcc00;margin-bottom:8px}\nhtml body .gstk{flex:none;width:38px!important;height:38px!important;padding:0!important;border-radius:50%!important;background:rgba(255,204,0,.14)!important;color:var(--ac,#ffcc00)!important;display:flex!important;align-items:center;justify-content:center;border:0!important;margin:0 2px}\nhtml body .gstk svg{width:19px;height:19px}html body .gstk.on{background:var(--ac,#ffcc00)!important;color:#171200!important}\n.gchip{display:flex;align-items:center;gap:8px;margin:-4px 0 10px;background:rgba(255,204,0,.1);border:1px solid rgba(255,204,0,.3);border-radius:999px;padding:5px 6px 5px 8px;font-size:13px;font-weight:600}\n.gchip .ims{display:flex}.gchip .ims span{width:24px;height:24px;margin-right:-6px;display:flex;align-items:center;justify-content:center}.gchip .ims img,.gchip .ims .nfw{width:22px!important;height:22px!important}\n.gchip .t{flex:1;margin-left:8px;color:var(--ac-tx,#ffcc00)}html body .gchip .x{width:26px!important;height:26px!important;padding:0!important;border-radius:50%!important;background:var(--card3)!important;color:#fff!important;font-size:16px}\n.gpk{position:fixed;inset:0;z-index:100003;background:rgba(5,5,10,.72);display:flex;align-items:flex-end;justify-content:center}\n.gpk-b{width:100%;max-width:460px;max-height:82vh;overflow:auto;background:var(--card,#1a1a21);border-radius:28px 28px 0 0;padding:16px 14px calc(16px + env(safe-area-inset-bottom,0px));color:#fff}\n.gpk-h{display:flex;align-items:center;justify-content:space-between}.gpk-h b{font:700 20px var(--disp,system-ui);letter-spacing:-.03em}\nhtml body .gpk-x{width:36px!important;height:36px!important;padding:0!important;border-radius:50%!important;background:var(--card3)!important;color:#fff!important;font-size:18px}\n.gpk-p{color:var(--mut);font-size:13.5px;margin:6px 2px 12px}.gpk-e{color:var(--mut);text-align:center;padding:30px 10px}\n.gpk-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}\n.gpk-c{position:relative;background:var(--card2);border-radius:20px;padding:10px 6px 8px;text-align:center;border:2px solid transparent;cursor:pointer}\n.gpk-c.on{border-color:var(--ac,#ffcc00);background:rgba(255,204,0,.08)}\n.gpk-c .im{height:60px;display:flex;align-items:center;justify-content:center}.gpk-c .im img,.gpk-c .im .nfw{width:56px!important;height:56px!important}\n.gpk-c .gpv{display:flex;align-items:center;justify-content:center;gap:4px;font-size:13px;font-weight:700;margin-top:4px}\n.gpk-c .q{position:absolute;top:6px;right:8px;font-size:11px;font-weight:800;color:var(--ac-tx,#ffcc00)}\n';
var css=`
.xi{display:inline-flex;align-items:center;justify-content:center;flex:none}.xi svg{width:100%;height:100%}
.xg{width:1em;height:1em;flex:none;vertical-align:-.14em}
.xbtn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border:0!important;border-radius:999px!important;padding:17px 18px!important;font:800 16px/1 var(--body,system-ui)!important;color:#fff!important;cursor:pointer;background:linear-gradient(180deg,#4b8cff,#2a63e6)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.25)!important}
.xbtn.y{background:var(--ac,#ffcc00)!important;color:#171200!important;box-shadow:none!important}
.xbtn:disabled{opacity:.5}
.xrow{display:flex;align-items:center;gap:8px;background:var(--card2,#22222b);border-radius:999px;padding:6px 6px 6px 20px;min-width:0}
.xrow span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--mut,#9393a1);font-size:14px}
.xrow button{width:44px;height:44px;flex:none;padding:0!important;border-radius:50%!important;background:var(--card3,#2c2c37)!important;color:#fff!important;display:flex;align-items:center;justify-content:center}
.xrow button .xi{width:20px;height:20px}
/* бесплатный кейс */
#v-fcase{margin:0 -14px;padding:0 14px 20px;position:relative}
.fc-hero{position:relative;margin:-14px -14px 0;padding:18px 18px 0;min-height:300px;overflow:hidden;background:radial-gradient(70% 55% at 50% 62%,rgba(70,140,255,.55),transparent 70%),linear-gradient(180deg,#0b1a52 0%,#10215f 45%,#0f0f13 100%)}
.fc-hero:before{content:"";position:absolute;inset:0;background-image:radial-gradient(1.6px 1.6px at 12% 18%,#fff,transparent),radial-gradient(1.2px 1.2px at 78% 12%,#fff,transparent),radial-gradient(1.4px 1.4px at 88% 44%,#cfe0ff,transparent),radial-gradient(1px 1px at 30% 52%,#fff,transparent),radial-gradient(1.5px 1.5px at 62% 30%,#fff,transparent),radial-gradient(1px 1px at 8% 70%,#cfe0ff,transparent),radial-gradient(1.2px 1.2px at 94% 76%,#fff,transparent);opacity:.8;animation:fcSnow 9s linear infinite}
@keyframes fcSnow{from{background-position:0 0}to{background-position:0 300px}}
.fc-hero .back{position:relative;z-index:2;margin:0 0 10px}
.fc-t{position:relative;z-index:2;font:700 30px/1.02 var(--disp,system-ui);letter-spacing:-.04em;text-transform:uppercase;background:linear-gradient(180deg,#fff,#b9d2ff);-webkit-background-clip:text;background-clip:text;color:transparent;margin:6px 0 6px}
.fc-s{position:relative;z-index:2;color:rgba(214,226,255,.62);font-size:15px;max-width:290px;line-height:1.35}
.fc-art{position:relative;z-index:1;display:flex;justify-content:center;margin:6px 0 -34px}
.fc-art img,.fc-art .nfw{width:210px!important;height:210px!important;object-fit:contain;filter:drop-shadow(0 18px 30px rgba(0,30,120,.6));animation:fcFloat 3.6s ease-in-out infinite}
.fc-art .em{font-size:150px;line-height:210px}
@keyframes fcFloat{50%{transform:translateY(-8px)}}
.fc-cloud{position:relative;z-index:2;height:60px;margin:0 -18px;background:radial-gradient(60% 100% at 20% 100%,#e9eefc 60%,transparent 61%),radial-gradient(55% 90% at 55% 105%,#f4f6ff 60%,transparent 61%),radial-gradient(50% 95% at 90% 100%,#e2e8fb 60%,transparent 61%);filter:drop-shadow(0 -6px 14px rgba(150,180,255,.35))}
.fc-act{position:relative;z-index:3;margin-top:-30px}
.fc-note{text-align:center;color:var(--mut,#9393a1);font-size:14px;line-height:1.4;margin:12px 10px 0}
.fc-card{position:relative;z-index:3;background:var(--card,#1a1a21);border-radius:30px;padding:14px;margin-top:-30px;border:1px solid var(--line)}
.fc-gift{display:flex;gap:14px;align-items:center}
.fc-gi{width:118px;height:118px;flex:none;border-radius:24px;background:var(--card2,#22222b);display:flex;align-items:center;justify-content:center}
.fc-gi img,.fc-gi .nfw{width:92px!important;height:92px!important}
.fc-gn b{display:block;font:600 21px/1.15 var(--body,system-ui);letter-spacing:-.02em}
.fc-gn small{display:block;color:var(--mut);font-size:14px;margin:3px 0 8px}
.fc-pill{display:inline-flex;align-items:center;gap:6px;background:var(--card2,#22222b);border-radius:999px;padding:6px 12px 6px 8px;font:700 16px var(--disp,system-ui);letter-spacing:-.02em}
.fc-pill .xg{font-size:20px}
.fc-cnt{display:flex;justify-content:space-between;color:var(--mut);font-size:14px;margin:18px 6px 8px}
.fc-seg{display:grid;gap:6px;margin:0 4px}.fc-seg i{height:5px;border-radius:9px;background:var(--card3,#2c2c37)}.fc-seg i.on{background:linear-gradient(90deg,#4b8cff,#7fb0ff)}
.fc-tm{color:var(--mut);font-size:13.5px;line-height:1.4;margin:12px 6px 14px}.fc-tm b{color:#fff;font-weight:600;font-variant-numeric:tabular-nums}
.fc-tabs{display:grid;grid-template-columns:1fr 1fr;background:var(--bg,#0f0f13);border-radius:999px;padding:5px;margin-bottom:12px}
.fc-tabs button{background:transparent!important;color:var(--mut)!important;border-radius:999px!important;padding:12px!important;font-weight:700}
.fc-tabs button.on{background:linear-gradient(180deg,#4b8cff,#2a63e6)!important;color:#fff!important}
.fc-box{background:var(--card2,#22222b);border-radius:24px;padding:16px;margin-bottom:12px}
.fc-box h4{margin:0 0 12px;font:700 17px var(--body,system-ui)}
.fc-box p{margin:-6px 0 12px;color:var(--mut);font-size:13.5px;line-height:1.35}
.fc-cond{display:flex;align-items:center;gap:12px;margin:10px 0}
.fc-cond .xi{width:40px;height:40px;border-radius:13px;background:rgba(75,140,255,.16);color:#7fb0ff;padding:9px;box-sizing:border-box}
.fc-cond>span:not(.xi){flex:1;font-size:15px;line-height:1.25}
.fc-cond em{font-style:normal;font-size:12px;color:var(--mut);background:var(--card3);border-radius:999px;padding:4px 10px}
.fc-mini{text-align:center;color:var(--mut);font-size:12.5px;margin:8px 0 10px}
.fc-ck{display:flex;align-items:center;gap:10px;width:100%;background:var(--card3,#2c2c37)!important;border-radius:999px!important;padding:13px 16px!important;color:#7fb0ff!important;font-weight:600!important;font-size:15px}
.fc-ck .xi{width:20px;height:20px}.fc-ck span{flex:1;text-align:left}
.fc-in{display:flex;gap:6px;background:var(--card3,#2c2c37);border-radius:999px;padding:5px}
.fc-in input{flex:1;min-width:0;margin:0!important;border:0!important;background:transparent!important;padding:10px 12px!important;font-size:16px;box-shadow:none!important}
.fc-in button{border-radius:999px!important;padding:10px 18px!important;background:linear-gradient(180deg,#4b8cff,#2a63e6)!important;color:#fff!important}
.fc-res{font-size:14px;margin-top:10px;line-height:1.35;min-height:18px}.fc-res.ok{color:#5fe39a}.fc-res.no{color:#ff8a8f}
.fc-fr{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.fc-fr div{display:flex;align-items:center;gap:6px;background:var(--card3);border-radius:999px;padding:4px 10px 4px 4px;font-size:13px}
.fc-fr img,.fc-fr i{width:22px;height:22px;border-radius:50%;background:#3a3a46;font-style:normal;display:flex;align-items:center;justify-content:center;font-size:11px}
.fc-fr .ok{color:#5fe39a}.fc-fr .no{color:#ff8a8f}
.fc-h{margin:26px 4px 4px;font:700 22px var(--disp,system-ui);letter-spacing:-.03em}
.fc-hs{color:var(--mut);margin:0 4px 14px;font-size:14px}
.fc-pool{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:var(--card);border-radius:26px;padding:8px}
.fc-pc{position:relative;border-radius:20px;overflow:hidden;background:linear-gradient(180deg,var(--c),rgba(0,0,0,.15))}
.fc-pc .im{height:104px;display:flex;align-items:center;justify-content:center;padding-top:16px}.fc-pc .im img,.fc-pc .im .nfw{width:74px!important;height:74px!important}
.fc-pc .pr{position:absolute;top:8px;left:8px;display:flex;align-items:center;gap:4px;background:rgba(0,0,0,.35);border-radius:999px;padding:3px 8px 3px 4px;font-size:12px;font-weight:700}
.fc-pc .nm{background:var(--card2);padding:9px 10px;border-radius:16px;margin:0 3px 3px}.fc-pc .nm b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fc-pc .nm small{color:var(--mut);font-size:11px}
.fc-spin{display:flex;gap:10px;justify-content:center;margin:4px 0 -20px;position:relative;z-index:3}
.fc-spin div{width:86px;height:86px;border-radius:22px;background:var(--card2);display:flex;align-items:center;justify-content:center;animation:fcPop .5s ease-in-out infinite alternate}
.fc-spin div img,.fc-spin div .nfw{width:64px!important;height:64px!important}
@keyframes fcPop{to{transform:translateY(-8px) scale(1.06)}}
.ban.b12{--c1:#0d2a8f;--c2:#3b7bff}
.fcban .be.gi{right:0!important;width:150px!important;height:150px!important;margin-top:-75px!important}.fcban .be img{width:150px!important;height:150px!important;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(0,0,0,.45))}
/* меню пополнения */
.dpm h3{display:flex;align-items:center;justify-content:space-between;font:700 21px var(--disp,system-ui);letter-spacing:-.03em;margin:8px 4px 14px;color:#fff}
.dpm-car{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -14px;padding:0 14px 4px;scrollbar-width:none}.dpm-car::-webkit-scrollbar{display:none}
.dpm-b{flex:0 0 78%;max-width:290px;scroll-snap-align:start;display:flex;align-items:center;gap:12px;background:#1f1f25;border-radius:26px;padding:10px 14px 10px 10px}
.dpm-b .im{width:72px;height:72px;flex:none;display:flex;align-items:center;justify-content:center}.dpm-b .im img,.dpm-b .im .nfw{width:66px!important;height:66px!important}
.dpm-b b{display:flex;align-items:center;gap:6px;font:700 19px var(--disp,system-ui);letter-spacing:-.03em;color:#fff}
.dpm-b small{display:block;color:#8e8e9a;font-size:12px;margin:2px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dpm-b button{border:0;border-radius:999px;background:#ffcc00;color:#171200;font:800 15px system-ui;padding:9px 20px;cursor:pointer}
.dpm-dots{display:flex;justify-content:center;gap:6px;margin:12px 0 22px}.dpm-dots i{width:8px;height:8px;border-radius:9px;background:#3a3a44;transition:width .2s,background .2s}.dpm-dots i.on{width:26px;background:#ffcc00}
.dpm-m{display:flex;align-items:center;gap:14px;width:100%;background:#1c1c22;border:0;border-radius:26px;padding:12px 18px 12px 12px;margin-bottom:10px;color:#fff;font:600 18px system-ui;cursor:pointer;text-align:left}
.dpm-m .ico{width:52px;height:52px;flex:none;border-radius:50%;background:#2a2a31;display:flex;align-items:center;justify-content:center}.dpm-m .ico svg{width:30px;height:30px}
.dpm-m .ico.f{background:none}.dpm-m .ico.f svg{width:52px;height:52px}
.dpm-m span{flex:1}
.dpm-m em{font-style:normal;background:#ffcc00;color:#171200;font:800 14px system-ui;border-radius:999px;padding:7px 14px}
.dpm-m .xi{width:22px;height:22px;color:#c9c9d3}
.dpm-hint{color:#8e8e9a;font-size:13px;line-height:1.4;margin:4px 6px 0}
/* профиль */
.gbp{margin-bottom:14px}
.gbp-u{display:flex;align-items:center;gap:12px;margin:4px 2px 18px}
.gbp-u .av{width:52px;height:52px;border-radius:50%;overflow:hidden;background:var(--card3);flex:none;display:flex;align-items:center;justify-content:center;font:700 20px var(--body)}
.gbp-u .av img{width:100%;height:100%;object-fit:cover}
.gbp-u b{font-weight:600;font-size:16px}.gbp-u small{display:block;color:var(--mut);font-size:13px}
.gbp-u .id{margin-left:auto;display:flex;align-items:center;gap:6px;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:8px 12px 8px 8px;font-size:13px;color:#fff}
.gbp-u .id .ic{width:28px;height:28px;border-radius:50%;background:var(--ac);color:#171200;display:flex;align-items:center;justify-content:center}.gbp-u .id .ic .xi{width:16px;height:16px}
.gbp-l{text-align:center;color:var(--mut);font-size:14px}
.gbp-v{display:flex;align-items:center;justify-content:center;gap:12px;font:700 52px/1.1 var(--disp,system-ui);letter-spacing:-.05em;margin:4px 0 18px}.gbp-v .xg{font-size:40px}
.gbp-btn{display:grid;grid-template-columns:1.25fr 52px 1fr;gap:10px}
.gbp-btn button{height:52px;border-radius:999px!important;padding:0!important;font:800 16px var(--body)!important}
.gbp-btn .a{background:var(--ac)!important;color:#171200!important}
.gbp-btn .h,.gbp-btn .w{background:var(--card)!important;color:#fff!important;border:1px solid var(--line)!important;display:flex;align-items:center;justify-content:center}.gbp-btn .h .xi{width:24px;height:24px}
.gbp-ban{position:relative;overflow:hidden;display:flex;align-items:center;height:110px;margin:14px 0 10px;border-radius:26px;padding:0 20px;background:radial-gradient(90% 140% at 100% 50%,rgba(90,160,255,.55),transparent 60%),linear-gradient(110deg,#0d2a8f,#2a63e6);cursor:pointer}
.gbp-ban b{position:relative;z-index:1;font:700 21px/1.05 var(--disp,system-ui);letter-spacing:-.03em;text-transform:uppercase;max-width:62%}
.gbp-ban small{display:block;font:500 12.5px var(--body);text-transform:none;letter-spacing:0;color:rgba(255,255,255,.75);margin-top:5px}
.gbp-ban .im{position:absolute;right:6px;bottom:-6px;width:124px;height:124px;display:flex;align-items:center;justify-content:center}.gbp-ban .im img{width:118px!important;height:118px!important;object-fit:contain;filter:drop-shadow(0 8px 16px rgba(0,0,0,.4))}
.gbp-g{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.gbp-t{background:var(--card);border:1px solid var(--line);border-radius:26px;padding:14px 16px 16px;position:relative}
.gbp-t .ic{width:40px;height:40px;border-radius:50%;background:var(--card2);display:flex;align-items:center;justify-content:center;color:var(--ac);margin-bottom:12px}.gbp-t .ic .xi{width:20px;height:20px}
.gbp-t b{display:flex;align-items:center;gap:6px;font:700 26px/1 var(--disp,system-ui);letter-spacing:-.04em}.gbp-t b .xg{font-size:20px}
.gbp-t small{display:block;color:var(--mut);font-size:14px;margin-top:6px}
.gbp-t .go{position:absolute;margin:0;right:12px;bottom:12px;width:46px;height:46px;border-radius:50%!important;padding:0!important;display:flex;align-items:center;justify-content:center}
.gbp-t .go.y{background:var(--ac)!important;color:#171200!important}.gbp-t .go.d{background:var(--card2)!important;color:#fff!important}.gbp-t .go .xi{width:22px;height:22px}
.gbp-ref{background:var(--card);border:1px solid var(--line);border-radius:30px;padding:14px;margin-top:10px}
.gbp-rh{display:flex;align-items:center;gap:12px;margin:2px 2px 14px}.gbp-rh .ic{width:44px;height:44px;border-radius:50%;background:var(--card2);color:var(--ac);display:flex;align-items:center;justify-content:center}.gbp-rh .ic .xi{width:22px;height:22px}
.gbp-rh b{display:block;font-weight:600;font-size:17px}.gbp-rh small{color:var(--mut);font-size:13.5px}
.gbp-ref .gbp-t{background:var(--card2);border:0;min-height:96px}
.gbp-ref .xrow{margin-top:10px;background:var(--card2)}
html body .pf-me>.pf-top,html body .pf-me>.pf-bl,html body .pf-me>.pf-bv,html body .pf-me>.pf-btns,html body .pf-me>.pf-hr{display:none!important}
html body .pf-me{padding:14px 16px 4px!important}
html body .xrow button{width:44px!important;height:44px!important;flex:none;padding:0!important;border-radius:50%!important;background:var(--card3,#2c2c37)!important;color:#fff!important;display:flex!important;align-items:center;justify-content:center;border:0!important}
html body .xrow button svg{width:20px;height:20px}
html body .gbp-t .go{position:absolute;right:12px;bottom:12px;width:46px!important;height:46px!important;border-radius:50%!important;padding:0!important;display:flex!important;align-items:center;justify-content:center;border:0!important}
html body .gbp-t .go.y{background:var(--ac)!important;color:#171200!important}html body .gbp-t .go.d{background:var(--card3)!important;color:#fff!important}
html body .gbp-t .go .xi{width:22px;height:22px}
html body .fc-ck{display:flex!important;align-items:center;gap:10px;width:100%;background:var(--card3,#2c2c37)!important;border-radius:999px!important;padding:14px 16px!important;color:#7fb0ff!important;font-weight:600!important;font-size:15px!important;border:0!important}
html body .fc-ck>span:not(.xi){flex:1 1 auto!important;text-align:left}
html body .fc-ck>.xi,html body .dpm-m>.xi{flex:0 0 22px!important;width:22px!important;height:22px!important}
html body .dpm-m>span:not(.xi){flex:1 1 auto!important}
html body .fc-tabs button{background:transparent!important;color:var(--mut)!important}
html body .fc-tabs button.on{background:linear-gradient(180deg,#4b8cff,#2a63e6)!important;color:#fff!important}
html body .gbp-btn .h,html body .gbp-btn .w{background:var(--card)!important;color:#fff!important;border:1px solid var(--line)!important;display:flex!important;align-items:center;justify-content:center}
html body .gbp-btn .a{background:var(--ac)!important;color:#171200!important}
html body .dpm-b button{background:#ffcc00!important;color:#171200!important;border-radius:999px!important;padding:9px 20px!important}
html body .gbp-u .id{background:var(--card)!important;color:#fff!important;border:1px solid var(--line)!important;border-radius:999px!important;padding:6px 12px 6px 6px!important;font-size:13px!important;font-weight:600!important}
`;
var stEl=el('style');stEl.textContent=css+CSS2;D.head.appendChild(stEl);

/* ---------- картинка кейса ---------- */
function caseArt(){
  try{var C=window.CASES||[];for(var i=0;i<C.length;i++){if(C[i]&&/Случайное/.test(C[i][1])&&/<img/.test(C[i][0]))return C[i][0]}
   for(i=0;i<C.length;i++)if(C[i]&&/<img/.test(C[i][0]))return C[i][0]}catch(e){}
  return '<span class="em">🎁</span>';
}

/* ================= бесплатный кейс ================= */
var FC=null,fcTab=0,fcTimer=0;
function fcSection(){
  var v=D.getElementById('v-fcase');if(v)return v;
  var m=$q('main');if(!m)return null;
  v=el('section','view');v.id='v-fcase';m.appendChild(v);return v;
}
function fcBanner(){
  var g=D.getElementById('v-games');if(!g||g.querySelector('.b12'))return;
  var b=el('div','ban b12 gbhero fcban');b.onclick=function(){go('fcase')};
  b.innerHTML='<span class="tag">FREE</span><div class="bt">Бесплатный кейс<small class="gbsub">Позови 3 друзей — забери подарок</small></div><div class="be gi fcbi">'+caseArt()+'</div>';
  var sec=g.querySelector('.sec');if(sec)sec.after(b);else g.prepend(b);
}
function fcLoad(){api('/api/fcase').then(function(d){FC=d;fcDraw()}).catch(function(){var v=fcSection();if(v&&!FC){v.innerHTML='';v.appendChild(back());v.appendChild(el('p','fc-note','Не удалось загрузить кейс. Проверь связь и открой ещё раз.'))}})}
function back(){var b=el('button','back','← Назад');b.onclick=function(){tab('games')};return b}
function left(ms){ms=Math.max(0,ms);var s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h<10?'0':'')+h+':'+(m<10?'0':'')+m+':'+(x<10?'0':'')+x}
function fcDraw(spin){
  var v=fcSection();if(!v||!FC)return;var d=FC,act=d.status==='active';
  clearInterval(fcTimer);v.innerHTML='';
  var hero=el('div','fc-hero');hero.appendChild(back());
  if(!act){hero.appendChild(el('div','fc-t','Бесплатный кейс'));hero.appendChild(el('div','fc-s','Приглашай друзей, открывай бесплатный кейс и получай подарки.'))}
  var art=el('div','fc-art');art.innerHTML=caseArt();hero.appendChild(art);hero.appendChild(el('div','fc-cloud'));v.appendChild(hero);
  if(spin){var sp=el('div','fc-spin');d.pool.forEach(function(p,i){var x=el('div');x.innerHTML=img(p.k,64);x.style.animationDelay=(i*.15)+'s';sp.appendChild(x)});v.appendChild(sp);return}
  if(!act){
    var a=el('div','fc-act'),b=el('button','xbtn','Открыть бесплатно');b.onclick=fcOpen;a.appendChild(b);
    var t=d.status==='burned'?'Прошлый подарок сгорел: друзья не успели открыть кейс за '+d.hours+' ч. Крути снова!':d.status==='done'?'Подарок «'+d.name+'» уже в инвентаре. Открой кейс снова — выпадет новый подарок.':'Открой кейс и узнай свой подарок. Он станет твоим, когда '+d.need+' друга откроют кейс по твоей ссылке.';
    a.appendChild(el('div','fc-note',t));v.appendChild(a);
  }else{
    var c=el('div','fc-card'),gf=el('div','fc-gift'),gi=el('div','fc-gi');gi.innerHTML=img(d.k,92);gf.appendChild(gi);
    var gn=el('div','fc-gn');gn.appendChild(el('b','',d.name));gn.appendChild(el('small','','Коллекция'));var pl=el('span','fc-pill');pl.innerHTML=GEM+'<span>'+F2(d.v)+'</span>';gn.appendChild(pl);gf.appendChild(gn);c.appendChild(gf);
    var cn=el('div','fc-cnt');cn.appendChild(el('span','','Засчитано друзей'));cn.appendChild(el('span','',Math.min(d.counted,d.need)+' / '+d.need));c.appendChild(cn);
    var sg=el('div','fc-seg');sg.style.gridTemplateColumns='repeat('+d.need+',1fr)';for(var i=0;i<d.need;i++)sg.appendChild(el('i',i<d.counted?'on':''));c.appendChild(sg);
    var tm=el('div','fc-tm');tm.innerHTML='Друг засчитается, когда откроет этот кейс. Не успеют — подарок сгорит через <b></b>';c.appendChild(tm);
    var tb=tm.querySelector('b'),off=d.now-Date.now();function tick(){var ms=d.until-(Date.now()+off);tb.textContent=left(ms);if(ms<=0){clearInterval(fcTimer);fcLoad()}}tick();fcTimer=setInterval(tick,1000);
    var tabs=el('div','fc-tabs'),t1=el('button',fcTab?'':'on','Условия'),t2=el('button',fcTab?'on':'','Чекер');t1.onclick=function(){fcTab=0;fcDraw()};t2.onclick=function(){fcTab=1;fcDraw()};tabs.appendChild(t1);tabs.appendChild(t2);c.appendChild(tabs);
    var bx=el('div','fc-box');
    if(!fcTab){
      bx.appendChild(el('h4','','Друг засчитается, если:'));
      [['link','Впервые в ChickyUp по твоей ссылке'],['box','Сам открыл кейс','при входе']].concat(d.premiumNeed?[['star','Есть Telegram Premium']]:[]).forEach(function(x){var r=el('div','fc-cond');r.appendChild(ic(x[0]));r.appendChild(el('span','',x[1]));if(x[2])r.appendChild(el('em','',x[2]));bx.appendChild(r)});
      bx.appendChild(el('div','fc-mini','Засчитывается один раз — при первом входе.'));
      var ck=el('button','fc-ck');ck.appendChild(ic('search'));ck.appendChild(el('span','','Проверить друга по @username'));ck.appendChild(ic('arrow'));ck.onclick=function(){fcTab=1;fcDraw()};bx.appendChild(ck);
    }else{
      bx.appendChild(el('h4','','Проверьте друга заранее'));bx.appendChild(el('p','','Узнайте, подходит ли аккаунт, до того как отправлять ссылку'));
      var iw=el('div','fc-in'),inp=el('input');inp.placeholder='@username друга';inp.autocapitalize='off';inp.spellcheck=false;var go2=el('button','','Проверить');iw.appendChild(inp);iw.appendChild(go2);bx.appendChild(iw);
      var rs=el('div','fc-res');bx.appendChild(rs);
      go2.onclick=function(){rs.className='fc-res';rs.textContent='Проверяем…';api('/api/fcase/check?u='+encodeURIComponent(inp.value)).then(function(j){rs.className='fc-res '+(j.ok?'ok':'no');rs.textContent=j.text}).catch(function(e){rs.className='fc-res no';rs.textContent=(e&&e.error)||'Не удалось проверить'})};
      bx.appendChild(el('div','fc-mini','Окончательно друг засчитывается после входа и открытия кейса'));
    }
    if(d.friends&&d.friends.length){var fr=el('div','fc-fr');d.friends.forEach(function(f){var x=el('div');if(f.ava){var im=new Image();im.src=f.ava;im.referrerPolicy='no-referrer';x.appendChild(im)}else x.appendChild(el('i','',(f.name||'?').charAt(0)));x.appendChild(el('span','',f.username?'@'+f.username:f.name));x.appendChild(el('span',f.ok?'ok':'no',f.ok?'✓':(f.opened?'нет Premium':'не открыл')));fr.appendChild(x)});bx.appendChild(fr)}
    c.appendChild(bx);
    var inv=el('button','xbtn','Позвать друзей');inv.onclick=function(){share(d.link,'🎁 Открой бесплатный кейс в ChickyUp и забери подарок!')};c.appendChild(inv);
    c.appendChild(linkRow(d.link,'🎁 Бесплатный кейс в ChickyUp'));
    v.appendChild(c);
  }
  v.appendChild(el('div','fc-h','Что может выпасть'));v.appendChild(el('div','fc-hs','Случайный подарок одной из этих коллекций'));
  var pool=el('div','fc-pool'),CL=['#b5463f','#4f9a4a','#9c8a62','#4a6fb5','#8a4fb5'];
  d.pool.forEach(function(p,i){var x=el('div','fc-pc');x.style.setProperty('--c',CL[i%CL.length]);var m=el('div','im');m.innerHTML=img(p.k,74);x.appendChild(m);var pr=el('div','pr');pr.innerHTML=GEM+F2(p.v);x.appendChild(pr);var nm=el('div','nm');nm.appendChild(el('b','',p.name));nm.appendChild(el('small','','Коллекция'));x.appendChild(nm);pool.appendChild(x)});
  v.appendChild(pool);
}
function linkRow(link,text){var r=el('div','xrow');r.appendChild(el('span','',link));var s=el('button');s.innerHTML=IC.share;s.onclick=function(){share(link,text)};var c=el('button');c.innerHTML=IC.copy;c.onclick=function(){copy(link,c)};r.appendChild(s);r.appendChild(c);return r}
function fcOpen(){
  var t0=Date.now();fcDraw(1);
  api('/api/fcase/open',{method:'POST'}).then(function(d){setTimeout(function(){FC=d;fcDraw();try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}},Math.max(0,1400-(Date.now()-t0)))})
   .catch(function(e){fcDraw();var n=$q('#v-fcase .fc-note');if(n){n.textContent=(e&&e.error)||'Не удалось открыть кейс';n.style.color='#ff8a8f'}});
}

/* ================= меню пополнения ================= */
var BON=null;
window.__dpMenu=function(o){
  var c=o.c,keys=o.TABS.map(function(t){return t[0]});
  var hid=[o.bl,o.tabs,o.st].concat(keys.map(function(k){return o.panes[k]}));
  var m=el('div','dpm');
  function show(k){m.style.display='none';o.bl.style.display='';o.sel(k);mode=k}
  function menu(){m.style.display='';hid.forEach(function(x){x.style.display='none'});mode=null}
  var mode=null;o.bk.onclick=function(){if(mode)menu();else o.close()};
  /* бонусы */
  var bh=el('h3','','Бонусы за пополнение');m.appendChild(bh);
  var car=el('div','dpm-car'),dots=el('div','dpm-dots');m.appendChild(car);m.appendChild(dots);
  function fill(t){car.innerHTML='';dots.innerHTML='';if(!t||!t.length){bh.style.display=car.style.display=dots.style.display='none';return}
    t.forEach(function(x){var b=el('div','dpm-b'),im=el('div','im');im.innerHTML=img(x.k,66);b.appendChild(im);var w=el('div');var h=el('b');h.innerHTML='От '+F2(x.min)+' '+GEM;w.appendChild(h);w.appendChild(el('small','',x.name+' · '+F2(x.v)+' Gram'));w.appendChild(el('small','dpm-x','Разгони ×'+x.x+' — до '+F2(x.goal)+' Gram'));var go2=el('button','','Пополнить');go2.onclick=function(){pick(x.min)};w.appendChild(go2);b.appendChild(w);car.appendChild(b);dots.appendChild(el('i'))});
    dot()}
  function dot(){var n=dots.children.length;if(!n)return;var i=Math.round(car.scrollLeft/Math.max(1,(car.scrollWidth-car.clientWidth))*(n-1))||0;[].forEach.call(dots.children,function(d,j){d.classList.toggle('on',j===i)})}
  car.addEventListener('scroll',dot,{passive:true});
  function pick(min){var k=keys.indexOf('gram')>=0?'gram':keys[0];show(k);var inp=o.panes[k].querySelector('input');if(inp){inp.value=k==='gram'?String(min/100/(o.i.rate||1)):String(min/100);inp.dispatchEvent(new Event('input'))}}
  if(BON)fill(BON);else api('/api/bonus').then(function(j){BON=j.tiers;fill(BON)}).catch(function(){fill(null)});
  /* способы */
  m.appendChild(el('h3','','Способ пополнения'));
  var SV={stars:'<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8z" fill="#ffc933" stroke="#f0a500" stroke-width=".8" stroke-linejoin="round"/></svg>',
   gift:'<svg viewBox="0 0 24 24" fill="#ffcc00"><path d="M3 9.5A1.5 1.5 0 0 1 4.5 8h15A1.5 1.5 0 0 1 21 9.5V12H3zM4 13h7.2v8H5.5A1.5 1.5 0 0 1 4 19.5zM12.8 13H20v6.5a1.5 1.5 0 0 1-1.5 1.5h-5.7zM11.2 8V12h1.6V8z"/><path d="M12 7.6C10.4 4 6.6 3.6 6.6 5.8 6.6 7.4 9 7.9 12 7.9zm0 0c1.6-3.6 5.4-4 5.4-1.8 0 1.6-2.4 2.1-5.4 2.1z"/></svg>',
   gram:'<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="26" fill="#18a8ff"/><path d="M15.5 21.2l4.4-5.7h12.2l4.4 5.7L26 38.6z" fill="#fff"/><path d="M15.5 21.2h21" stroke="#18a8ff" stroke-width="1.6"/><path d="M26 23l1.4 2.9 3.1.4-2.3 2.1.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.1 3.1-.4z" fill="#18a8ff"/></svg>',
   usdt:'<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="26" fill="#26a17b"/><path d="M16 15h20v5h-7.5v3.2c5.3.3 9.2 1.4 9.2 2.7s-3.9 2.4-9.2 2.7V38h-5V28.6c-5.3-.3-9.2-1.4-9.2-2.7s3.9-2.4 9.2-2.7V20H16z" fill="#fff"/><path d="M14.3 25.9c0 1 5.2 1.9 11.7 1.9s11.7-.9 11.7-1.9" fill="none" stroke="#26a17b" stroke-width="1.8"/></svg>'};
  function row(svg,full,txt,badge,fn){var b=el('button','dpm-m');var i=el('div','ico'+(full?' f':''));i.innerHTML=svg;b.appendChild(i);b.appendChild(el('span','',txt));if(badge)b.appendChild(el('em','',badge));b.appendChild(ic('arrow'));b.onclick=fn;m.appendChild(b)}
  if(keys.indexOf('stars')>=0)row(SV.stars,0,'Stars',null,function(){show('stars')});
  row(SV.gift,0,'Gifts',null,function(){var w=window.Telegram&&Telegram.WebApp;o.close();try{if(window.invTg)invTg({preventDefault:function(){}});else tgLink('https://t.me/thegift_relayer')}catch(e){tgLink('https://t.me/thegift_relayer')}});
  if(keys.indexOf('gram')>=0)row(SV.gram,1,'Gram',null,function(){show('gram')});
  if(keys.indexOf('crypto')>=0)row(SV.usdt,1,'USDT','Новое!',function(){show('crypto')});
  m.appendChild(el('div','dpm-hint','Gifts — отправь NFT-подарок боту @thegift_relayer, он появится в инвентаре.'));
  o.hd.after(m);menu();
};

/* ================= профиль ================= */
var REFD=null,WAL=null;
function tgUser(){try{return (window.Telegram&&Telegram.WebApp.initDataUnsafe.user)||{}}catch(e){return {}}}
function prof(){
  var v=D.getElementById('v-prof');if(!v||!v.classList.contains('on'))return;
  var me=v.querySelector('.pf-me');if(!me||v.querySelector('.gbp'))return;
  var S0=window.S||{},u=tgUser(),box=el('div','gbp');
  var ur=el('div','gbp-u'),av=el('div','av');if(u.photo_url){var im=new Image();im.src=u.photo_url;im.referrerPolicy='no-referrer';av.appendChild(im)}else av.textContent=(u.first_name||u.username||'?').charAt(0).toUpperCase();ur.appendChild(av);
  var nm=el('div');nm.appendChild(el('b','',u.username||[u.first_name,u.last_name].filter(Boolean).join(' ')||'Игрок'));if(u.username&&u.first_name)nm.appendChild(el('small','',u.first_name));ur.appendChild(nm);
  if(u.id){var idb=el('button','id');var ii=el('span','ic');ii.appendChild(ic('copy'));idb.appendChild(ii);idb.appendChild(el('span','','ID '+u.id));idb.onclick=function(){copy(String(u.id),ii)};ur.appendChild(idb)}
  box.appendChild(ur);
  box.appendChild(el('div','gbp-l','Ваш баланс'));var bv=el('div','gbp-v');bv.innerHTML=GEM+'<span>'+F(S0.b)+'</span>';box.appendChild(bv);
  var bt=el('div','gbp-btn'),a=el('button','a','Пополнить'),h=el('button','h'),w=el('button','w','Вывести');h.appendChild(ic('hist'));
  a.onclick=function(){window.__dpOpen&&__dpOpen(1)};w.onclick=function(){window.__dpOpen&&__dpOpen(2)};
  h.onclick=function(){var r=[].filter.call(v.querySelectorAll('.pf-lr'),function(x){return /История/.test(x.textContent)})[0];if(r)r.click()};
  bt.appendChild(a);bt.appendChild(h);bt.appendChild(w);box.appendChild(bt);
  var bn=el('div','gbp-ban');bn.innerHTML='<b>Бесплатный кейс<small>Позови 3 друзей — забери подарок</small></b><div class="im">'+caseArt()+'</div>';bn.onclick=function(){go('fcase')};box.appendChild(bn);
  var g=el('div','gbp-g');function tile(i,val,lbl,gem){var t=el('div','gbp-t'),c=el('div','ic');c.appendChild(ic(i));t.appendChild(c);var b=el('b');b.innerHTML=(gem?'':'')+val+(gem?' '+GEM:'');t.appendChild(b);t.appendChild(el('small','',lbl));return t}
  var st=S0.stats||{};g.appendChild(tile('dollar',WAL?F2(WAL.sumWd||0):'—','Выведено',1));g.appendChild(tile('up',String(st.n||0),'Ставок'));box.appendChild(g);
  var rf=el('div','gbp-ref');box.appendChild(rf);refFill(rf);
  v.prepend(box);
  if(!WAL)api('/api/wallet').then(function(j){WAL=j;var t=box.querySelector('.gbp-t b');if(t)t.innerHTML=F2(j.sumWd||0)+' '+GEM}).catch(function(){});
}
function refFill(rf){
  function draw(d){rf.innerHTML='';var hh=el('div','gbp-rh'),c=el('div','ic');c.appendChild(ic('users'));hh.appendChild(c);var t=el('div');t.appendChild(el('b','','Реферальная программа'));t.appendChild(el('small','',(d?d.pct:10)+'% от пополнений друзей'));hh.appendChild(t);rf.appendChild(hh);
    if(!d){rf.appendChild(el('div','fc-mini','Загружаем…'));return}
    var g=el('div','gbp-g'),t1=el('div','gbp-t'),t2=el('div','gbp-t');
    t1.appendChild(el('b','',String(d.friends)));t1.appendChild(el('small','',plural(d.friends,'Друг','Друга','Друзей')));var p=el('button','go y');p.appendChild(ic('users'));p.innerHTML='<span class="xi" style="font:800 26px/1 system-ui">+</span>';p.onclick=function(){share(d.link,'🐥 Играй со мной в ChickyUp!')};t1.appendChild(p);
    var e=el('b');e.innerHTML=F2(d.pending)+' '+GEM;t2.appendChild(e);t2.appendChild(el('small','','К выплате'));var cl=el('button','go '+(d.pending>=d.min?'y':'d'));cl.appendChild(ic('ne'));cl.onclick=function(){if(d.pending<d.min){toast('Забрать можно от '+F2(d.min)+' Gram');return}cl.disabled=true;api('/api/ref/claim',{method:'POST'}).then(function(j){REFD=j;toast('+'+F2(j.coins)+' Gram на баланс');setTimeout(function(){location.reload()},900)}).catch(function(x){cl.disabled=false;toast((x&&x.error)||'Ошибка')})};t2.appendChild(cl);
    g.appendChild(t1);g.appendChild(t2);rf.appendChild(g);rf.appendChild(linkRow(d.link,'🐥 Играй со мной в ChickyUp!'))}
  draw(REFD);api('/api/ref').then(function(d){REFD=d;draw(d)}).catch(function(){})
}
function plural(n,a,b,c){n=Math.abs(n)%100;var x=n%10;return n>10&&n<20?c:x>1&&x<5?b:x==1?a:c}
function toast(t){var e=D.getElementById('toast');if(e){e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(function(){e.style.display='none'},2500)}}


/* ================= бонусные подарки (заблокированы до отыгрыша) ================= */
function lbCard(){
  var L=(window.S&&S.lb)||[];if(!L.length)return null;
  var w=el('div','lbw');
  L.forEach(function(x){var c=el('div','lbc'),im=el('div','im');im.innerHTML=img(x.k,64);c.appendChild(im);
    var m=el('div','m'),nm=(window.FX&&FX.NF&&FX.NF[x.k])?FX.NF[x.k][0]:'Подарок';m.appendChild(el('small','',x.live?'Бонус · сейчас в игре':'Бонус за пополнение · 🔒 '+nm));
    var b=el('b');b.innerHTML=F2(x.c)+' '+GEM+' <i>→ '+F2(x.goal)+'</i>';m.appendChild(b);
    var pr=Math.min(100,Math.log(Math.max(1,x.c/x.v)+0)/Math.log(x.goal/x.v)*100)||0,bar=el('div','bar'),fi=el('i');fi.style.width=Math.max(3,pr)+'%';bar.appendChild(fi);m.appendChild(bar);
    m.appendChild(el('span','','×'+(x.c/x.v).toFixed(2).replace('.',',')+' из ×'+Math.round(x.goal/x.v)+' · ставь бонусом через 🎁 у ставки'));c.appendChild(m);w.appendChild(c)});
  return w;
}
function lbPlace(){
  var L=(window.S&&S.lb)||[],sig=JSON.stringify(L);
  [['v-prof','.gbp-btn'],['v-inv',null]].forEach(function(z){var v=D.getElementById(z[0]);if(!v||!v.classList.contains('on'))return;var old=v.querySelector('.lbw');
    if(old&&old.dataset.s===sig)return;if(old)old.remove();var c=lbCard();if(!c)return;c.dataset.s=sig;
    var a=z[1]&&v.querySelector(z[1]);if(a)a.after(c);else{var h=v.querySelector('h2');if(h)h.after(c);else v.prepend(c)}})
}

/* ================= ставка подарками во всех играх ================= */
var GMAP={bet:'rbet',upbet:'up',slbet:'slot',dcbet:'dice',minbet:'mnstart',bbet:'bstart',rcbet:'race',jbet:'jbet',pbet:'pvbet'},STK=null,ownSet=0;
function curOf(){try{return localStorage.getItem('chickyup_cur')||'gram'}catch(e){return 'gram'}}
function toCur(c){var k=curOf();if(k==='gram')return Math.round(c)/100;var R=null;try{R=JSON.parse(localStorage.getItem('chickyup_rates')||'null')}catch(e){}if(!R||!(R.gramUsd>0))return Math.round(c)/100;var usd=c/100*R.gramUsd;
  if(k==='usdt')return Math.floor(usd*100)/100;if(k==='stars')return R.starUsd>0?Math.floor(usd/R.starUsd):Math.round(c)/100;return R.usdRub>0?Math.floor(usd*R.usdRub*100)/100:Math.round(c)/100}
function gbtn(){
  Object.keys(GMAP).forEach(function(id){var inp=D.getElementById(id);if(!inp)return;var wrap=inp.closest('.stake')||inp.parentNode;if(wrap.querySelector('.gstk'))return;
    var b=el('button','gstk');b.type='button';b.innerHTML=IC.gift;b.title='Поставить подарками';b.onclick=function(e){e.preventDefault();picker(id)};
    var last=wrap.querySelector('.sk:last-of-type');if(last&&last.parentNode===wrap)wrap.insertBefore(b,last);else wrap.appendChild(b);
    if(!inp.__gs){inp.__gs=1;inp.addEventListener('input',function(){if(!ownSet&&STK&&STK.id===id&&!STK.bonus)clearStk()})}
  })
}
function chip(){D.querySelectorAll('.gchip').forEach(function(c){c.remove()});if(!STK)return;var inp=D.getElementById(STK.id);if(!inp)return;var wrap=inp.closest('.stake')||inp.parentNode;
  if(STK.bonus){var x0=((window.S&&S.lb)||[]).filter(function(x){return x.t===STK.bonus})[0];if(!x0){STK=null;return}var cb=el('div','gchip'),ib=el('span','ims'),sb=el('span');sb.innerHTML=img(x0.k,22);ib.appendChild(sb);cb.appendChild(ib);cb.appendChild(el('span','t','Ставка бонусом · на бонусе '+F2(x0.c)+' Gram'+(x0.live?' (в игре)':'')));var xb=el('button','x','×');xb.type='button';xb.onclick=function(){STK=null;chip()};cb.appendChild(xb);wrap.after(cb);return}
  var c=el('div','gchip');var ims=el('span','ims');STK.ks.slice(0,4).forEach(function(k){var i=el('span');i.innerHTML=img(k,22);ims.appendChild(i)});c.appendChild(ims);
  c.appendChild(el('span','t',STK.ks.length+' '+plural(STK.ks.length,'подарок','подарка','подарков')+' · '+F2(STK.v)+' Gram'));var x=el('button','x','×');x.type='button';x.onclick=clearStk;c.appendChild(x);wrap.after(c);
  D.querySelectorAll('.gstk').forEach(function(b){b.classList.toggle('on',b.closest('.stake')===wrap||b.parentNode===wrap)})}
function clearStk(){var had=STK;STK=null;chip();D.querySelectorAll('.gstk.on').forEach(function(b){b.classList.remove('on')});if(had){var i=D.getElementById(had.id);if(i){ownSet=1;i.value='';i.dispatchEvent(new Event('input'));ownSet=0}}}
function picker(id){
  var G=(window.S&&S.g)||{},keys=Object.keys(G).map(Number).filter(function(k){return G[k]>0}).sort(function(a,b){return FX.cv(b)-FX.cv(a)}),sel={};
  if(STK&&STK.id===id)STK.ks.forEach(function(k){sel[k]=(sel[k]||0)+1});
  var o=el('div','gpk'),bx=el('div','gpk-b');o.appendChild(bx);o.onclick=function(e){if(e.target===o)o.remove()};
  var hd=el('div','gpk-h');hd.appendChild(el('b','','Ставка подарками'));var x=el('button','gpk-x','×');x.onclick=function(){o.remove()};hd.appendChild(x);bx.appendChild(hd);
  bx.appendChild(el('p','gpk-p','Выбери подарки из инвентаря. Ставка = их цена. Выигрыш придёт подарками, мелкий остаток — в Gram. В общих играх (джекпот, Ice vs Fire) выигрыш в Gram.'));
  var LB=((window.S&&S.lb)||[]).filter(function(x){return !x.live});
  if(LB.length&&{bet:1,upbet:1,slbet:1,dcbet:1,minbet:1,bbet:1,rcbet:1}[id]){bx.appendChild(el('div','gpk-s','Бонус за пополнение'));LB.forEach(function(x){var r=el('button','gpk-bn'),im=el('span','im');im.innerHTML=img(x.k,40);r.appendChild(im);var t=el('span','t');t.innerHTML='<b>'+F2(x.c)+' '+GEM+'</b><small>цель '+F2(x.goal)+' Gram · '+((window.FX&&FX.NF[x.k])?FX.NF[x.k][0]:'')+'</small>';r.appendChild(t);r.appendChild(el('em','','Играть'));
    r.onclick=function(){var inp=D.getElementById(id),cur=inp?parseFloat(String(inp.value).replace(',','.')):0,mx=toCur(x.c);STK={id:id,bonus:x.t,v:x.c,k:x.k,ks:[]};if(inp&&!(cur>0&&cur<=mx)){ownSet=1;inp.value=String(Math.min(mx,toCur(Math.max(10,Math.floor(x.c/10)))));inp.dispatchEvent(new Event('input'));ownSet=0}o.remove();chip()};bx.appendChild(r)});
    bx.appendChild(el('div','gpk-s','Подарки из инвентаря'))}
  else if(LB.length)bx.appendChild(el('p','gpk-p','Бонусом за пополнение здесь играть нельзя — только в ракете, апгрейде, слотах, дайсах, минах, зайчике и гонке.'));
  if(!keys.length){bx.appendChild(el('div','gpk-e','В инвентаре нет подарков. Открой кейс или отправь подарок боту @thegift_relayer.'));D.body.appendChild(o);return}
  var gr=el('div','gpk-g');bx.appendChild(gr);
  var go2=el('button','xbtn y');bx.appendChild(go2);
  function tot(){var v=0,n=0;Object.keys(sel).forEach(function(k){v+=FX.cv(+k)*sel[k];n+=sel[k]});return{v:v,n:n}}
  function upd(){var t=tot();go2.textContent=t.n?'Поставить '+t.n+' '+plural(t.n,'подарок','подарка','подарков')+' · '+F2(t.v)+' Gram':'Выбери подарки';go2.disabled=!t.n;
    [].forEach.call(gr.children,function(c){var k=+c.dataset.k,n=sel[k]||0;c.classList.toggle('on',n>0);c.querySelector('.q').textContent=n?(G[k]>1?n+'/'+G[k]:'✓'):(G[k]>1?'×'+G[k]:'')})}
  keys.forEach(function(k){var c=el('div','gpk-c');c.dataset.k=k;var m=el('div','im');m.innerHTML=img(k,56);c.appendChild(m);var pv=el('div','gpv');pv.innerHTML=GEM+F2(FX.cv(k));c.appendChild(pv);c.appendChild(el('div','q'));
    c.onclick=function(){var n=sel[k]||0;sel[k]=n>=G[k]?0:n+1;if(!sel[k])delete sel[k];upd()};gr.appendChild(c)});
  go2.onclick=function(){var t=tot();if(!t.n)return;var ks=[];Object.keys(sel).forEach(function(k){for(var i=0;i<sel[k];i++)ks.push(+k)});STK={id:id,ks:ks,v:t.v};
    var inp=D.getElementById(id);if(inp){ownSet=1;inp.value=String(toCur(t.v));inp.dispatchEvent(new Event('input'));ownSet=0}
    o.remove();chip()};
  upd();D.body.appendChild(o);
}
function gpNote(r){var g=r&&r.res&&r.res.gp;if(g&&g.length)setTimeout(function(){toast('🎁 Выигрыш подарками: '+g.map(function(k){return (window.FX&&FX.NF[k])?FX.NF[k][0]:'подарок'}).join(', '))},gpDelay(r));return r}
function gpDelay(r){return r.res.fin||r.res.v!==undefined||r.res.won!==undefined?4000:300}
function wrapAct(){var F1=window.FANUP_SERVER&&FANUP_SERVER.act;if(!F1||F1.__gk)return;
  var F0=function(){return F1.apply(this,arguments).then(gpNote)};
  var A=function(body,opt){if(STK&&STK.bonus&&body&&GMAP[STK.id]===body.a&&body.bonus===undefined){body=Object.assign({},body,{bonus:STK.bonus});return F0.call(this,body,opt).then(function(r){setTimeout(chip,300);return r},function(e){setTimeout(chip,300);throw e})}
    if(STK&&!STK.bonus&&body&&GMAP[STK.id]===body.a&&!body.gifts){var my=STK;body=Object.assign({},body,{gifts:my.ks});
      return F0.call(this,body,opt).then(function(r){if(STK===my){STK=null;chip()}return r})}
    return F0.apply(this,arguments)};A.__gk=1;FANUP_SERVER.act=A}

/* ---------- запуск ---------- */
function hookTab(){var f=window.tab;if(typeof f!=='function'||f.__fc)return;var g=function(t){if(t==='fcase'){fcSection();if(!FC)fcDraw0();fcLoad()}var r=f.apply(this,arguments);if(t==='prof')setTimeout(prof,60);return r};g.__fc=1;g.__gb=f.__gb;window.tab=g;
  var gg=window.go;if(typeof gg==='function'&&!gg.__fc){var h2=function(t){if(t==='fcase'){window.tab('fcase');D.querySelectorAll('nav button').forEach(function(b){b.classList.remove('on')});window.scrollTo(0,0);return}return gg.apply(this,arguments)};h2.__fc=1;window.go=h2}}
function fcDraw0(){var v=fcSection();if(!v)return;v.innerHTML='';var hero=el('div','fc-hero');hero.appendChild(back());hero.appendChild(el('div','fc-t','Бесплатный кейс'));var art=el('div','fc-art');art.innerHTML=caseArt();hero.appendChild(art);hero.appendChild(el('div','fc-cloud'));v.appendChild(hero)}
var tq=0,lbSig='';function tickAll(){fcBanner();prof();lbPlace();gbtn();wrapAct();var sg=JSON.stringify((window.S&&S.lb)||[]);if(sg!==lbSig){lbSig=sg;if(STK&&STK.bonus)chip()}}
setInterval(function(){var sg=JSON.stringify((window.S&&S.lb)||[]);if(sg!==lbSig){lbSig=sg;if(STK&&STK.bonus)chip();lbPlace()}},1000);window.__gbProf=prof;
function init(){fcSection();hookTab();tickAll();try{new MutationObserver(function(){if(!tq)tq=setTimeout(function(){tq=0;tickAll()},120)}).observe(D.body,{childList:true,subtree:true})}catch(e){}}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',init);else init();
setTimeout(init,1500);
})();
