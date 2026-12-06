/* yuval.js — כפתור צף בכל מסך, כרטיס בדף הבית ומסך שיחה מלא. השרת: פונקציית Supabase בשם yuval.
   אפשר לצלם תרגיל, לשלוח את השאלה שמופיעה עכשיו בתרגול, לשמוע את התשובה בקול ולהכתיב בקול. */
(function(){
'use strict';
var W=window,D=document;if(W.__yuval)return;W.__yuval=1;
if(/[?&]hmedit=1/.test(location.search))return;
var FN='https://wyceomianzohukvsmgwz.supabase.co/functions/v1/yuval',PK='sb_publishable_PmwWFTGPL2WdhWiGE82bnw_-ySMSB4-',TOK='sb-wyceomianzohukvsmgwz-auth-token',HK='hamama-yuval-chat',MK='hamama-yuval-mute';
var IMG_SRC='./yuval/IMG_1308.jpeg';
function $(s,r){return (r||D).querySelector(s)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}}
function token(){try{var t=JSON.parse(ls(TOK)||'null');return t&&(t.access_token||(t.currentSession&&t.currentSession.access_token))}catch(e){return null}}
function uname(){var n='';try{var a=JSON.parse(ls('hamama-auth')||'null');n=(a&&a.name)||ls('hamama-user-name')||''}catch(e){}return String(n).trim().split(/\s+/)[0]||''}
function hello(){var h=new Date().getHours();return h<5?'לילה טוב':h<12?'בוקר טוב':h<17?'צהריים טובים':h<21?'ערב טוב':'לילה טוב'}
var SVG_AV='<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#15803d"/><circle cx="32" cy="32" r="31" fill="#4ade80" opacity=".35" transform="translate(-6 -6) scale(1.02)"/><circle cx="32" cy="27" r="11" fill="#eafff2"/><path d="M13 54c3-10 11-15 19-15s16 5 19 15" fill="#eafff2"/><path d="M36 6l-9 17h7l-4 13 12-18h-7l5-12z" fill="#FFD23F" stroke="#7a5200" stroke-width="1.5" stroke-linejoin="round" opacity=".95"/></svg>';
var AV='<img src="'+IMG_SRC+'" alt="יובל" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'block\'"><span class="av-fb" style="display:none">'+SVG_AV+'</span>';
var css='#yvFab{position:fixed;left:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 80px);z-index:60;display:flex;align-items:center;gap:8px;height:56px;padding:4px;border-radius:30px;border:0;background:rgba(6,24,15,.92);box-shadow:0 10px 28px rgba(0,0,0,.45),0 0 0 1.5px rgba(74,222,128,.55);cursor:pointer;transition:transform .2s,opacity .2s;direction:rtl}'+
 '#yvFab .av{position:relative;width:48px;height:48px;flex:none;border-radius:50%;overflow:hidden;animation:yvBreath 3.2s ease-in-out infinite}#yvFab .av img,#yvFab .av svg{width:100%;height:100%;object-fit:cover;display:block}'+
 '#yvFab .av i{position:absolute;right:1px;bottom:2px;width:12px;height:12px;border-radius:50%;background:#22c55e;border:2px solid #06180f}'+
 '#yvFab b{color:#eafff2;font:800 14px Heebo,Rubik,sans-serif;padding:0 6px 0 2px;white-space:nowrap;max-width:140px;overflow:hidden;transition:max-width .35s,padding .35s}#yvFab.mini b{max-width:0;padding:0}'+
 '@keyframes yvBreath{50%{transform:scale(1.05)}}html.hm-lock #yvFab,body.imm #yvFab,html.hme-on #yvFab,body.yv-open #yvFab,body.yv-hide #yvFab{opacity:0;pointer-events:none;transform:scale(.6)}'+
 '#yvCard{display:flex;gap:12px;align-items:center;margin:0 0 16px;padding:14px;border-radius:18px;background:linear-gradient(135deg,rgba(34,197,94,.16),rgba(14,122,68,.08));border:1px solid rgba(74,222,128,.45);cursor:pointer;text-align:right;width:100%;color:inherit;font:inherit}'+
 '#yvCard .av{width:58px;height:58px;flex:none;border-radius:50%;overflow:hidden;animation:yvBreath 3.2s ease-in-out infinite}#yvCard .av img,#yvCard .av svg{width:100%;height:100%;object-fit:cover;display:block}#yvCard b{display:block;font:900 18px Rubik,Heebo,sans-serif}#yvCard p{margin:3px 0 8px;font-size:14.5px;opacity:.85;line-height:1.45}'+
 '#yvCard .bs{display:flex;gap:6px;flex-wrap:wrap}#yvCard .bs span{padding:6px 12px;border-radius:99px;background:rgba(74,222,128,.18);border:1px solid rgba(74,222,128,.4);font-weight:800;font-size:13px}'+
 '#yv{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;background:#06140d;color:#eafff2;font-family:Heebo,Rubik,system-ui,sans-serif;direction:rtl;transform:translateY(100%);transition:transform .32s cubic-bezier(.2,.8,.2,1)}#yv.on{transform:none}'+
 '#yv .hd{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 8px) 10px 8px;background:#0a2016;border-bottom:1px solid rgba(74,222,128,.18)}'+
 '#yv .hd button{width:40px;height:40px;border-radius:12px;border:0;background:rgba(255,255,255,.06);color:#eafff2;font-size:18px;cursor:pointer;flex:none}'+
 '#yv .hd .av{width:44px;height:44px;flex:none;position:relative;border-radius:50%;overflow:hidden}#yv .hd .av img,#yv .hd .av svg{width:100%;height:100%;object-fit:cover;display:block}#yv .hd .av i{position:absolute;right:0;bottom:1px;width:11px;height:11px;border-radius:50%;background:#22c55e;border:2px solid #0a2016}'+
 '#yv .hd .nm{flex:1;min-width:0}#yv .hd b{display:block;font:900 17px Rubik,Heebo,sans-serif}#yv .hd small{display:block;font-size:12.5px;color:#86efac;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
 '#yv .ms{flex:1;overflow-y:auto;padding:14px 12px 8px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch;background:radial-gradient(700px 400px at 80% 0%,rgba(34,197,94,.08),transparent 60%)}'+
 '#yv .m{display:flex;gap:8px;align-items:flex-end;max-width:92%}#yv .m.u{align-self:flex-end;flex-direction:row-reverse}#yv .m.a{align-self:flex-start}'+
 '#yv .m .av{width:30px;height:30px;flex:none;border-radius:50%;overflow:hidden}#yv .m .av img,#yv .m .av svg{width:100%;height:100%;object-fit:cover;display:block}#yv .m.u .av{display:none}'+
 '#yv .bb{padding:10px 13px;border-radius:18px;font-size:15.5px;line-height:1.6;word-break:break-word;unicode-bidi:plaintext}'+
 '#yv .m.a .bb{background:#123222;border:1px solid rgba(74,222,128,.16);border-bottom-right-radius:6px}#yv .m.u .bb{background:#1f7a49;color:#fff;border-bottom-left-radius:6px}'+
 '#yv .m.sys .bb{background:rgba(250,204,21,.1);border:1px solid rgba(250,204,21,.4);color:#fde68a}'+
 '#yv .bb p{margin:0 0 6px}#yv .bb p:last-child{margin:0}#yv .bb ul,#yv .bb ol{margin:4px 0 6px;padding-inline-start:20px}#yv .bb li{margin:2px 0}#yv .bb code{font-family:ui-monospace,Menlo,monospace;background:rgba(0,0,0,.3);padding:1px 5px;border-radius:5px;font-size:.92em}'+
 '#yv .bb .f{display:block;direction:ltr;text-align:left;font-family:ui-monospace,Menlo,monospace;background:rgba(0,0,0,.28);padding:6px 10px;border-radius:9px;margin:6px 0;font-size:.95em;overflow-x:auto;white-space:pre}'+
 '#yv .bb img{display:block;max-width:220px;max-height:220px;border-radius:12px;margin-bottom:6px}#yv .bb strong{color:#bbf7d0}#yv .m.u .bb strong{color:#fff}'+
 '#yv .act{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;padding-inline-start:38px}#yv .act button{height:28px;padding:0 9px;border-radius:9px;border:0;background:rgba(255,255,255,.06);color:#a7f3d0;font:700 12px Heebo,sans-serif;cursor:pointer}#yv .act button.on{background:#22c55e;color:#052e16}'+
 '#yv .src{display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;padding-inline-start:38px}#yv .src a{font-size:11.5px;padding:3px 8px;border-radius:8px;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.25);color:#86efac;text-decoration:none;max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
 '#yv .ty .bb{display:flex;gap:5px;align-items:center;padding:14px 16px}#yv .ty i{width:7px;height:7px;border-radius:50%;background:#86efac;animation:yvDot 1.2s infinite}#yv .ty i:nth-child(2){animation-delay:.15s}#yv .ty i:nth-child(3){animation-delay:.3s}'+
 '@keyframes yvDot{0%,60%,100%{transform:none;opacity:.4}30%{transform:translateY(-5px);opacity:1}}'+
 '#yv .cur::after{content:"▍";animation:yvBlink 1s steps(2) infinite;color:#86efac}@keyframes yvBlink{50%{opacity:0}}'+
 '#yv .sg{display:flex;gap:6px;overflow-x:auto;padding:6px 12px;scrollbar-width:none}#yv .sg::-webkit-scrollbar{display:none}#yv .sg button{flex:none;padding:8px 12px;border-radius:99px;border:1px solid rgba(74,222,128,.35);background:rgba(74,222,128,.08);color:#d1fae5;font:700 13px Heebo,sans-serif;cursor:pointer}'+
 '#yv .pv{display:flex;align-items:center;gap:8px;padding:6px 12px}#yv .pv img{width:52px;height:52px;object-fit:cover;border-radius:10px}#yv .pv button{border:0;background:rgba(255,255,255,.08);color:#fff;border-radius:8px;padding:5px 9px;cursor:pointer}'+
 '#yv .cp{display:flex;gap:6px;align-items:flex-end;padding:8px 10px calc(env(safe-area-inset-bottom,0px) + 8px);background:#0a2016;border-top:1px solid rgba(74,222,128,.18)}'+
 '#yv .cp textarea{flex:1;min-height:44px;max-height:140px;resize:none;border-radius:22px;border:1px solid rgba(74,222,128,.3);background:#06140d;color:#eafff2;padding:11px 14px;font:16px Heebo,sans-serif;outline:none;line-height:1.35}'+
 '#yv .cp .ib{width:44px;height:44px;flex:none;border-radius:50%;border:0;background:rgba(255,255,255,.07);color:#d1fae5;font-size:19px;cursor:pointer;position:relative;overflow:hidden;display:grid;place-items:center}'+
 '#yv .cp .ib input{position:absolute;inset:0;opacity:0;cursor:pointer}#yv .cp .snd{background:#22c55e;color:#052e16}#yv .cp .snd:disabled{opacity:.4}#yv .cp .mic.on{background:#ef4444;color:#fff;animation:yvBreath 1s infinite}'+
 '#yv .ft{font-size:11px;text-align:center;color:#6b9a80;padding:0 12px 4px}';
function addCss(){if($('#yvCss'))return;var s=D.createElement('style');s.id='yvCss';s.textContent=css;D.head.appendChild(s)}

/* ---------- מצב ---------- */
var H=[],busy=false,pendImg=null,rec=null,speaking=null;
function load(){try{var o=JSON.parse(ls(HK)||'null');H=(o&&o.m)||[]}catch(e){H=[]}}
function save(){try{ls(HK,JSON.stringify({m:H.slice(-40).map(function(x){return {r:x.r,c:x.c,t:x.t,img:x.img?1:0,src:x.src,sys:x.sys,fb:x.fb}})}))}catch(e){}}

/* ---------- עיצוב התשובה ---------- */
function md(t){var L=String(t||'').replace(/\r/g,'').split('\n'),out=[],list=null;
  var inl=function(s){return esc(s).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>')};
  var flush=function(){if(list){out.push('<'+list.t+'>'+list.i.join('')+'</'+list.t+'>');list=null}};
  L.forEach(function(l){var m;if(!l.trim()){flush();return}
    if((m=l.match(/^\s*[-•*]\s+(.*)/))){if(!list||list.t!=='ul'){flush();list={t:'ul',i:[]}}list.i.push('<li>'+inl(m[1])+'</li>');return}
    if((m=l.match(/^\s*(\d+)[.)]\s+(.*)/))){if(!list||list.t!=='ol'){flush();list={t:'ol',i:[]}}list.i.push('<li>'+inl(m[2])+'</li>');return}
    flush();var heb=(l.match(/[א-ת]/g)||[]).length;
    if(/[=√×÷²³∑Ω]/.test(l)&&heb<4&&l.length<120&&!/^\*\*/.test(l.trim()))out.push('<span class="f">'+inl(l.trim())+'</span>');else out.push('<p dir="auto">'+inl(l.replace(/^#+\s*/,''))+'</p>')});
  flush();return out.join('')}

/* ---------- ממשק ---------- */
function build(){if($('#yv'))return;addCss();
  var p=D.createElement('div');p.id='yv';p.setAttribute('role','dialog');p.setAttribute('aria-label','שיחה עם יובל');
  p.innerHTML='<div class="hd"><button type="button" data-y="close" aria-label="סגירה">→</button><span class="av">'+AV+'<i></i></span><div class="nm"><b>יובל</b><small id="yvSt">מחובר · כאן בשבילך</small></div><button type="button" data-y="new" aria-label="שיחה חדשה" title="שיחה חדשה">🗒️</button></div>'+
   '<div class="ms" id="yvMs" aria-live="polite"></div><div class="sg" id="yvSg"></div><div class="pv" id="yvPv" hidden></div>'+
   '<div class="cp"><label class="ib" title="צילום או תמונה" aria-label="צילום או תמונה">📷<input type="file" id="yvImg" accept="image/*"></label><textarea id="yvIn" rows="1" placeholder="שאלו את יובל כל דבר…" enterkeyhint="send" aria-label="הודעה ליובל"></textarea><button type="button" class="ib mic" id="yvMic" aria-label="הכתבה בקול">🎤</button><button type="button" class="ib snd" id="yvSend" aria-label="שליחה">➤</button></div>'+
   '<div class="ft">יובל הוא עוזר דיגיטלי ויכול לטעות. בשטח קובעים התקנות והמדריך.</div>';
  D.body.appendChild(p);
  var inp=$('#yvIn');inp.addEventListener('input',function(){inp.style.height='auto';inp.style.height=Math.min(140,inp.scrollHeight)+'px';ui()});
  inp.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&!('ontouchstart' in W)){e.preventDefault();send()}});
  $('#yvSend').onclick=function(){send()};
  $('#yvImg').onchange=function(){var f=this.files&&this.files[0];this.value='';if(f)prepImg(f)};
  $('#yvMic').onclick=mic;
  p.addEventListener('click',function(e){var b=e.target.closest('[data-y]');if(!b)return;var a=b.dataset.y;
    if(a==='close')close();else if(a==='new'){if(H.length&&!confirm('להתחיל שיחה חדשה?'))return;H=[];save();render()}
    else if(a==='sg'){if(b.dataset.v==='__screen')screenAsk();else if(b.dataset.v==='__cam')$('#yvImg').click();else{inp.value=b.dataset.v;send()}}
    else if(a==='say')say(b,+b.dataset.i);else if(a==='copy'){var t=H[+b.dataset.i];try{navigator.clipboard.writeText(t.c);b.textContent='✓ הועתק'}catch(x){}}
    else if(a==='up'||a==='down'){var m=H[+b.dataset.i];if(m.fb)return;m.fb=a;save();render();fb(a==='up')}
    else if(a==='pvx'){pendImg=null;ui()}});
  if(!(W.SpeechRecognition||W.webkitSpeechRecognition))$('#yvMic').hidden=true}
function msgHtml(m,i){var av='<span class="av">'+AV+'</span>';
  if(m.ty)return '<div class="m a ty">'+av+'<div class="bb"><i></i><i></i><i></i></div></div>';
  var body=m.r==='user'?(m.imgUrl?'<img src="'+m.imgUrl+'" alt="">':(m.img?'<p>📷 תמונה</p>':''))+(m.c?'<p dir="auto">'+esc(m.c).replace(/\n/g,'<br>')+'</p>':''):md(m.c);
  var h='<div class="m '+(m.r==='user'?'u':'a')+(m.sys?' sys':'')+'">'+av+'<div class="bb'+(m.live?' cur':'')+'">'+body+'</div></div>';
  if(m.r==='assistant'&&!m.live&&!m.sys&&!m.hello){h+='<div class="act"><button type="button" data-y="say" data-i="'+i+'">🔊 הקראה</button><button type="button" data-y="copy" data-i="'+i+'">📋 העתקה</button><button type="button" data-y="up" data-i="'+i+'" class="'+(m.fb==='up'?'on':'')+'" aria-label="תשובה טובה">👍</button><button type="button" data-y="down" data-i="'+i+'" class="'+(m.fb==='down'?'on':'')+'" aria-label="תשובה לא טובה">👎</button></div>';
    if(m.src&&m.src.length)h+='<div class="src">'+m.src.map(function(s){return '<a href="'+esc(s.u||'#home')+'" title="'+esc(s.s+' · '+s.t)+'" data-ysrc>📖 '+esc(s.t)+'</a>'}).join('')+'</div>'}
  return h}
function render(){var box=$('#yvMs');if(!box)return;var L=H.slice();if(!L.length)L=[{r:'assistant',hello:1,c:hello()+(uname()?' '+uname():'')+'! 👋\nאני **יובל**. אפשר לשאול אותי כל דבר: תרגיל, תקנה, מושג שלא הבנת או שאלה מהמבחן.\nאפשר גם לצלם לי תרגיל 📷, ואני אפתור ואסביר שלב אחרי שלב.'}];
  box.innerHTML=L.map(msgHtml).join('')+(busy&&!(H.length&&H[H.length-1].live)?msgHtml({ty:1}):'');box.scrollTop=box.scrollHeight;ui()}
function patchLive(){var box=$('#yvMs'),last=H[H.length-1];if(!box||!last)return;var bs=box.querySelectorAll('.m.a .bb'),b=bs[bs.length-1];if(!b){render();return}
  var nearBottom=box.scrollHeight-box.scrollTop-box.clientHeight<120;b.innerHTML=md(last.c);if(nearBottom)box.scrollTop=box.scrollHeight}
function ui(){var s=$('#yvSend');if(!s)return;s.disabled=busy||!($('#yvIn').value.trim()||pendImg);
  var pv=$('#yvPv');if(pendImg){pv.hidden=false;pv.innerHTML='<img src="'+pendImg.url+'" alt=""><span style="font-size:13px;color:#a7f3d0">התמונה תצורף לשאלה</span><button type="button" data-y="pvx">✕</button>'}else{pv.hidden=true;pv.innerHTML=''}
  var sg=$('#yvSg'),scr=screenText();sg.hidden=busy||H.length>2&&!scr;
  var ch=[];if(scr)ch.push(['__screen','📋 השאלה שעל המסך']);if(!H.length){ch.push(['__cam','📷 לצלם תרגיל'],['תסביר לי חוק אוהם כאילו אני בשבוע הראשון','⚡ חוק אוהם בפשטות'],['מה ההבדל בין הארקה לאיפוס?','🛡️ הארקה מול איפוס'],['איך מחשבים מפל מתח בכבל?','📉 מפל מתח'],['תן לי 3 שאלות תרגול על ממסר פחת','📝 תרגל אותי'])}
  sg.innerHTML=ch.map(function(c){return '<button type="button" data-y="sg" data-v="'+esc(c[0])+'">'+esc(c[1])+'</button>'}).join('');if(!ch.length)sg.hidden=true}
function status(t){var e=$('#yvSt');if(e)e.textContent=t}
function open(prefill){build();load();render();D.body.classList.add('yv-open');requestAnimationFrame(function(){$('#yv').classList.add('on')});if(prefill)$('#yvIn').value=prefill;setTimeout(function(){if(!('ontouchstart' in W))$('#yvIn').focus()},350);ui();
  try{history.pushState({yv:1},'')}catch(e){}}
function close(fromPop){var p=$('#yv');if(!p||!p.classList.contains('on'))return;if(!fromPop){try{if(history.state&&history.state.yv)history.back()}catch(e){}}p.classList.remove('on');D.body.classList.remove('yv-open');try{speechSynthesis.cancel()}catch(e){}stopMic()}
addEventListener('popstate',function(){if($('#yv')&&$('#yv').classList.contains('on'))close(true)});
D.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-ysrc]');if(a){close()}});

/* ---------- תמונה ---------- */
function prepImg(f){var fr=new FileReader();fr.onload=function(){var im=new Image();im.onload=function(){var M=1568,k=Math.min(1,M/Math.max(im.width,im.height)),c=D.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
  var u=c.toDataURL('image/jpeg',.85);pendImg={url:u,data:u.split(',')[1],media_type:'image/jpeg'};ui();var i=$('#yvIn');if(!i.value)i.placeholder='מה לעשות עם התמונה? (אפשר גם לשלוח בלי טקסט)'};im.onerror=function(){alert('לא הצלחתי לפתוח את התמונה')};im.src=fr.result};fr.readAsDataURL(f)}

/* ---------- השאלה שעל המסך (מתוך הכלי הפתוח) ---------- */
function activeDoc(){var f=D.querySelector('#frames iframe.on');try{return f&&f.contentDocument}catch(e){return null}}
function screenText(){var d=activeDoc();if(!d)return '';var vis=function(el){return el&&el.offsetParent!==null};
  var q=['#qText','#qt','.qtext','#qbody .qcard'].map(function(s){return d.querySelector(s)}).filter(vis)[0];if(!q)return '';
  var t=(q.innerText||'').trim(),img=q.querySelector('img');var opts=[].slice.call(d.querySelectorAll('#qOpts button,#opts button,.opts button,.qopts button')).filter(vis).map(function(b,i){return b.innerText.trim()}).filter(Boolean);
  if(!t&&!img)return '';return (t?t:'(השאלה מופיעה באיור)')+(opts.length?'\nתשובות: '+opts.join(' | '):'')}
function screenImg(){var d=activeDoc();if(!d)return null;var im=d.querySelector('#qbody .qcard img,#qt img,.qimg,#qImg img,#qText img');if(!im||!im.complete||!im.naturalWidth)return null;
  try{var k=Math.min(1,1568/Math.max(im.naturalWidth,im.naturalHeight)),c=D.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);var u=c.toDataURL('image/jpeg',.88);return {url:u,data:u.split(',')[1],media_type:'image/jpeg'}}catch(e){return null}}
function screenAsk(){var t=screenText();if(!t){alert('לא מצאתי שאלה פתוחה על המסך. פתחו שאלה בתרגול ונסו שוב.');return}var im=screenImg();if(im)pendImg=im;$('#yvIn').value='תעזור לי עם השאלה שעל המסך: מה התשובה הנכונה ולמה?';send(t)}

/* ---------- פירוק זרם SSE ---------- */
function extractSseChunk(chunk){
  var out='';
  var lines=chunk.split(/\r?\n/);
  for(var i=0;i<lines.length;i++){
    var line=lines[i].trim();
    if(!line.startsWith('data:'))continue;
    var payload=line.slice(5).trim();
    if(!payload||payload==='[DONE]')continue;
    try{
      var obj=JSON.parse(payload);
      var delta=obj&&obj.choices&&obj.choices[0]&&obj.choices[0].delta;
      if(delta&&typeof delta.content==='string')out+=delta.content;
      else if(obj&&obj.choices&&obj.choices[0]&&obj.choices[0].message&&typeof obj.choices[0].message.content==='string')out+=obj.choices[0].message.content;
      else if(typeof obj.text==='string')out+=obj.text;
    }catch(e){}
  }
  return out;
}

/* ---------- שליחה וזרימה ---------- */
function ctx(screen){return {title:D.title,page:location.hash.slice(1),name:uname(),screen:screen||''}}
function send(screen){if(busy)return;var inp=$('#yvIn'),t=inp.value.trim();if(!t&&!pendImg)return;
  if(!navigator.onLine){H.push({r:'user',c:t});H.push({r:'assistant',sys:1,c:'אין כרגע חיבור לאינטרנט, ואני צריך אותו כדי לענות. נסו שוב כשיש קליטה 📶'});save();render();return}
  var img=pendImg;pendImg=null;inp.value='';inp.style.height='auto';inp.placeholder='שאלו את יובל כל דבר…';
  H.push({r:'user',c:t,img:!!img,imgUrl:img&&img.url,t:Date.now()});busy=true;render();status('מקליד…');
  var tk=token();if(!tk){busy=false;H.push({r:'assistant',sys:1,c:'צריך להתחבר מחדש לקמפוס כדי לדבר איתי.'});save();render();status('מחובר · כאן בשבילך');return}
  var msgs=H.filter(function(m){return !m.sys&&!m.hello&&m.c}).slice(-12).map(function(m){return {role:m.r,content:m.c}});if(!msgs.length||msgs[msgs.length-1].role!=='user')msgs.push({role:'user',content:t||'מה יש בתמונה?'});
  var body={messages:msgs,ctx:ctx(screen)};if(img)body.image={media_type:img.media_type,data:img.data};
  var live=null,meta=null,accum='';
  fetch(FN,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk,apikey:PK},body:JSON.stringify(body)}).then(function(r){
    var ct=r.headers.get('content-type')||'';if(!r.ok||ct.indexOf('application/json')>=0)return r.json().then(function(j){throw {msg:(j&&j.msg)||'יובל לא זמין כרגע. נסו שוב עוד רגע.'}});
    var rd=r.body.getReader(),dec=new TextDecoder(),buf='',raf=0;
    var pump=function(){return rd.read().then(function(x){if(x.done){if(buf.trim())accum+=extractSseChunk(buf);return}
      buf+=dec.decode(x.value,{stream:true});
      var parts=buf.split(/\r?\n\r?\n/);
      buf=parts.pop()||'';
      for(var i=0;i<parts.length;i++){
        var sepIdx=parts[i].indexOf('\u001e');
        if(sepIdx>=0){try{meta=JSON.parse(parts[i].slice(sepIdx+1))}catch(e){}accum+=extractSseChunk(parts[i].slice(0,sepIdx))}
        else{accum+=extractSseChunk(parts[i])}
      }
      if(!live&&accum){live={r:'assistant',c:'',live:true,t:Date.now()};H.push(live);render()}
      if(live){live.c=accum;if(!raf)raf=requestAnimationFrame(function(){raf=0;patchLive()})}return pump()})};
    return pump()}).then(function(){if(live){live.live=false;if(meta&&meta.src)live.src=meta.src;try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}if(ls(MK)==='auto')say(null,H.length-1)}else H.push({r:'assistant',sys:1,c:'לא הגיעה תשובה. נסו לנסח שוב.'});
      if(meta&&meta.cap&&meta.cap<1000&&meta.cap-meta.n<=3)H.push({r:'assistant',sys:1,c:'נשארו לך היום עוד '+(meta.cap-meta.n)+' שאלות.'})})
   .catch(function(e){if(live){live.live=false;live.c+='\n\n(החיבור נקטע. נסו שוב.)'}else H.push({r:'assistant',sys:1,c:(e&&e.msg)||'לא הצלחתי להתחבר. בדקו את החיבור ונסו שוב.'})})
   .then(function(){busy=false;save();render();status('מחובר · כאן בשבילך')})}
function fb(good){var tk=token();if(!tk)return;fetch('https://wyceomianzohukvsmgwz.supabase.co/rest/v1/rpc/yuval_feedback',{method:'POST',headers:{'Content-Type':'application/json',apikey:PK,Authorization:'Bearer '+tk},body:JSON.stringify({good:good})}).catch(function(){})}

/* ---------- קול ---------- */
function say(btn,i){try{var S=W.speechSynthesis;if(!S)return;if(speaking===i){S.cancel();speaking=null;if(btn)btn.textContent='🔊 הקראה';return}S.cancel();var m=H[i];if(!m)return;
  var txt=m.c.replace(/\*\*/g,'').replace(/`/g,'').replace(/[•\-]\s/g,'. ');var u=new SpeechSynthesisUtterance(txt);u.lang='he-IL';u.rate=1.02;var v=S.getVoices().filter(function(v){return /^he/i.test(v.lang)})[0];if(v)u.voice=v;
  u.onend=function(){speaking=null;if(btn)btn.textContent='🔊 הקראה'};speaking=i;if(btn)btn.textContent='⏹ עצירה';S.speak(u)}catch(e){}}
function mic(){var R=W.SpeechRecognition||W.webkitSpeechRecognition;if(!R)return;if(rec){stopMic();return}rec=new R();rec.lang='he-IL';rec.interimResults=true;rec.continuous=false;var base=$('#yvIn').value;
  rec.onresult=function(e){var t='';for(var i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;$('#yvIn').value=(base?base+' ':'')+t;ui()};rec.onend=function(){stopMic();if($('#yvIn').value.trim())send()};rec.onerror=function(){stopMic()};
  try{rec.start();$('#yvMic').classList.add('on');status('מקשיב…')}catch(e){rec=null}}
function stopMic(){if(rec){try{rec.stop()}catch(e){}rec=null}var m=$('#yvMic');if(m)m.classList.remove('on');status('מחובר · כאן בשבילך')}

/* ---------- כפתור צף וכרטיס בדף הבית ---------- */
function fab(){if($('#yvFab'))return;addCss();var b=D.createElement('button');b.id='yvFab';b.type='button';b.setAttribute('aria-label','שיחה עם יובל, העוזר החכם');b.innerHTML='<span class="av">'+AV+'<i></i></span><b>שאלו את יובל</b>';b.onclick=function(){open()};D.body.appendChild(b);
  setTimeout(function(){b.classList.add('mini')},6000);
  var home=D.querySelector('#home .wrap'),chips=home&&home.querySelector('nav.chips');if(home&&chips&&!$('#yvCard')){var c=D.createElement('button');c.id='yvCard';c.type='button';
    c.innerHTML='<span class="av">'+AV+'</span><span><b>יובל · העוזר החכם שלך</b><p>שואלים כל דבר: תרגיל, תקנה או מושג. יובל מכיר את כל החומר של הקורסים ומסביר כמו מדריך.</p><span class="bs"><span>💬 לשאול</span><span data-cam>📷 לצלם תרגיל</span></span></span>';
    c.onclick=function(e){open();if(e.target.closest('[data-cam]'))setTimeout(function(){$('#yvImg').click()},350)};home.insertBefore(c,chips)}}
function boot(){fab();var upd=function(){var h=location.hash.slice(1);D.body.classList.toggle('yv-hide',h==='sim-vr'||h==='sim-plan'||h.indexOf('games')===0||h==='lab-digital')};upd();addEventListener('hashchange',upd)}
W.HMYuval={open:open,close:close,isOpen:function(){var p=$('#yv');return !!(p&&p.classList.contains('on'))}};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();