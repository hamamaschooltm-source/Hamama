/* קמפוס חממ״ה · עריכה חיה
   קובץ אחד שרץ בדף הקמפוס ובכל כלי שנטען בתוכו.
   1. אצל כל המשתמשים: מחיל את השינויים שפורסמו באפליקציית הניהול (טקסטים, תמונות, קישורים, הסתרה, סדר ובלוקים חדשים).
   2. במצב עריכה (הקמפוס פתוח בתוך אפליקציית הניהול עם ?hmedit=1): מאפשר לבחור כל רכיב על המסך ולערוך אותו.
   השינויים נשמרים ב-campus_content.v.dom לפי מסמך: main = דף הקמפוס, <id> = כלי (למשל campus = בטיחות). */
(function(){
'use strict';
var W=window,D=document,me=D.currentScript,DOC=(me&&me.dataset.doc)||'main',IS_MAIN=DOC==='main';
if(W.__hmeLoaded)return;W.__hmeLoaded=1;
var HUB=null;try{if(!IS_MAIN&&W.parent!==W&&W.parent.HMED)HUB=W.parent.HMED}catch(e){}
var EDIT=IS_MAIN?(/[?&]hmedit=1/.test(location.search)&&W.parent!==W):!!HUB;
var ROOTS=IS_MAIN?['home','courses','sims','subjects','soon','feed','law']:null;
var SKIP={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEMPLATE:1,LINK:1,META:1},LEAF={SVG:1,svg:1,CANVAS:1,IFRAME:1,VIDEO:1,SELECT:1,TEXTAREA:1,INPUT:1,PICTURE:1};
var NOEDIT='#hmBoard,#hmBanner,#greet,#status,#busy,#frames,#reelScroll,#lwMsgs,#lwPages,#lwLoad,#lwSug,.hme-ui,[data-hme-no]';
var BLOCK=/^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DETAILS|DIV|DL|FIELDSET|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|UL|IMG|IFRAME|VIDEO|CANVAS|SVG|svg|SELECT|TEXTAREA|INPUT|BUTTON)$/;

/* ---------- סימון: לכל רכיב מזהה קבוע לפי המבנה המקורי של הדף ---------- */
function stampKids(el,base){var cnt={},c=el.firstElementChild;
  while(c){var t=c.tagName;if(!SKIP[t]){cnt[t]=(cnt[t]||0)+1;var hk=c.id?'#'+c.id:base+'>'+t.toLowerCase()+cnt[t];if(!c.hasAttribute('data-hk'))c.setAttribute('data-hk',hk);if(!LEAF[t])stampKids(c,c.getAttribute('data-hk'))}c=c.nextElementSibling}}
function stamp(){if(IS_MAIN)ROOTS.forEach(function(id){var r=D.getElementById(id);if(r){r.setAttribute('data-hk','#'+id);stampKids(r,'#'+id)}});else{D.body.setAttribute('data-hk','body');stampKids(D.body,'body')}}
function find(hk){try{return D.querySelector('[data-hk="'+(W.CSS&&CSS.escape?CSS.escape(hk):hk.replace(/"/g,'\\"'))+'"]')}catch(e){return null}}

/* ---------- ניקוי: רק עיצוב טקסט בסיסי וקישורים בטוחים ---------- */
var OKT={B:1,STRONG:1,I:1,EM:1,U:1,BR:1,A:1,SMALL:1,MARK:1,SUB:1,SUP:1,CODE:1,SPAN:1};
function safeUrl(u){u=String(u||'').trim();if(/^(https?:\/\/|#|tel:|mailto:)/i.test(u)&&!/[\s"'<>]/.test(u.replace(/ /g,'')))return u;if(/^[\w\-\/\.]+\.(pdf|png|jpe?g|webp|mp4|htm)$/i.test(u))return u;return ''}
function clean(html){var t=D.createElement('template');t.innerHTML=String(html||'');
  (function walk(n){var k=n.firstChild;while(k){var nx=k.nextSibling;if(k.nodeType===1){if(!OKT[k.tagName]){walk(k);while(k.firstChild)n.insertBefore(k.firstChild,k);n.removeChild(k)}else{var href=k.tagName==='A'?safeUrl(k.getAttribute('href')):'';
      for(var i=k.attributes.length-1;i>=0;i--)k.removeAttribute(k.attributes[i].name);if(href){k.setAttribute('href',href);if(/^https?:/i.test(href)){k.setAttribute('target','_blank');k.setAttribute('rel','noopener')}}walk(k)}}else if(k.nodeType!==3)n.removeChild(k);k=nx}})(t.content);
  return t.innerHTML.replace(/(<br>\s*)+$/,'')}
function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(m){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]})}

/* ---------- בלוקים חדשים ---------- */
function vidEmbed(u){u=String(u||'').trim();var m=u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w\-]{6,})/i);if(m)return 'https://www.youtube-nocookie.com/embed/'+m[1]+'?rel=0&playsinline=1';
  m=u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);if(m)return 'https://player.vimeo.com/video/'+m[1];return ''}
function build(b){b=b||{};var k=b.k,el;
  if(k==='h'){el=D.createElement('h3');el.className='hme-b hme-h';el.innerHTML=clean(b.h||'כותרת חדשה')}
  else if(k==='img'){el=D.createElement('figure');el.className='hme-b hme-img'+(b.w==='half'?' half':'');var s=safeUrl(b.s);el.innerHTML=(s?'<img src="'+esc(s)+'" alt="'+esc(b.alt||'')+'" loading="lazy">':'<div class="hme-ph">🖼️ תמונה</div>')+(b.c?'<figcaption>'+esc(b.c)+'</figcaption>':'')}
  else if(k==='vid'){el=D.createElement('div');el.className='hme-b hme-vid';var e=vidEmbed(b.v),s2=safeUrl(b.v);
    el.innerHTML=e?'<div class="hme-r"><iframe src="'+esc(e)+'" title="'+esc(b.c||'סרטון')+'" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>':s2?'<video src="'+esc(s2)+'" controls playsinline preload="metadata"></video>':'<div class="hme-ph">🎬 סרטון</div>';
    if(b.c)el.innerHTML+='<p class="hme-cap">'+esc(b.c)+'</p>'}
  else if(k==='btn'){el=D.createElement('a');el.className='hme-b hme-btn';var l=safeUrl(b.l);el.href=l||'#';if(/^https?:/i.test(l)){el.target='_blank';el.rel='noopener'}el.innerHTML=clean(b.h||'כפתור')}
  else if(k==='hr'){el=D.createElement('hr');el.className='hme-b hme-hr'}
  else if(k==='sp'){el=D.createElement('div');el.className='hme-b hme-sp'}
  else if(k==='note'){el=D.createElement('div');el.className='hme-b hme-note t-'+(b.t||'g');el.innerHTML='<span class="hme-ni">'+esc(b.i||'💡')+'</span><div class="hme-nt">'+clean(b.h||'טקסט ההודעה')+'</div>'}
  else{el=D.createElement('p');el.className='hme-b hme-p';el.innerHTML=clean(b.h||'פסקה חדשה')}
  return el}

/* ---------- החלה וביטול ---------- */
var AP={n:[],o:[],e:[]};
function revert(){AP.n.forEach(function(n){if(n.parentNode)n.parentNode.removeChild(n)});
  AP.o.slice().reverse().forEach(function(x){x.kids.forEach(function(k){if(k.parentNode===x.p)x.p.appendChild(k)})});
  AP.e.slice().reverse().forEach(function(x){var el=x.el;if('h' in x)el.innerHTML=x.h;if('s' in x){el.setAttribute('src',x.s);if(x.ss!=null)el.setAttribute('srcset',x.ss)}if('l' in x){if(x.l==null)el.removeAttribute('href');else el.setAttribute('href',x.l)}el.classList.remove('hme-x')});
  AP={n:[],o:[],e:[]}}
function getV(){if(HUB)return HUB.draft||{};if(IS_MAIN&&W.__hmPreview)return W.__hmPreview;try{var c=JSON.parse(localStorage.getItem('hamama-content')||'null');return (c&&c.v)||{}}catch(e){return {}}}
function docData(){var v=getV();return (v.dom&&v.dom[DOC])||null}
function apply(){revert();var d=docData();if(!d)return;
  var N=d.n||{},ids=Object.keys(N),left=ids.slice(),guard=0;
  while(left.length&&guard++<8){left=left.filter(function(id){var x=N[id],p=find(x.p);if(!p)return guard<8;var a=x.a?find(x.a):null;if(x.a&&!a)return guard<8;
      var el=build(x.b);el.setAttribute('data-hk','n:'+id);if(a&&a.parentNode===p)p.insertBefore(el,a.nextSibling);else p.insertBefore(el,p.firstChild);AP.n.push(el);return false})}
  Object.keys(d.o||{}).forEach(function(phk){var p=find(phk);if(!p)return;var kids=[].slice.call(p.children);AP.o.push({p:p,kids:kids});
    var listed=d.o[phk].map(function(hk){return kids.find(function(k){return k.getAttribute('data-hk')===hk})}).filter(Boolean),rest=kids.filter(function(k){return listed.indexOf(k)<0});
    listed.concat(rest).forEach(function(k){p.appendChild(k)})});
  Object.keys(d.e||{}).forEach(function(hk){var x=d.e[hk],el=find(hk);if(!el)return;var o={el:el};
    if(x.h!=null){o.h=el.innerHTML;el.innerHTML=clean(x.h)}
    if(x.s!=null&&safeUrl(x.s)){var im=el.tagName==='IMG'?el:el.querySelector('img');if(im){o.el=im;o.s=im.getAttribute('src');o.ss=im.getAttribute('srcset');im.setAttribute('src',safeUrl(x.s));im.removeAttribute('srcset');AP.e.push(o);o={el:el}}}
    if(x.l!=null){var a=el.tagName==='A'?el:el.closest('a');if(a){var o2={el:a,l:a.getAttribute('href')};a.setAttribute('href',safeUrl(x.l)||'#');AP.e.push(o2)}}
    if(x.x){el.classList.add('hme-x')}
    AP.e.push(o)})}

/* ---------- עיצוב ---------- */
var css='html:not(.hme-on) .hme-x{display:none!important}'+
 '.hme-b{box-sizing:border-box;max-width:100%}.hme-h{margin:18px 0 8px;font-size:clamp(20px,5vw,26px);font-weight:800;line-height:1.25}.hme-p{margin:8px 0;font-size:16px;line-height:1.6}'+
 '.hme-img{margin:14px auto;text-align:center}.hme-img img{display:block;width:100%;height:auto;border-radius:16px}.hme-img.half{max-width:50%}.hme-img figcaption,.hme-cap{margin:6px 0 0;font-size:13.5px;opacity:.75;text-align:center}'+
 '.hme-vid{margin:14px 0}.hme-r{position:relative;padding-top:56.25%;border-radius:16px;overflow:hidden;background:#000}.hme-r iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.hme-vid video{display:block;width:100%;border-radius:16px;background:#000}'+
 '.hme-btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;margin:10px 0;padding:0 20px;border-radius:14px;background:linear-gradient(180deg,#41DD8A,#24B56A);color:#03140B!important;font-weight:800;text-decoration:none}'+
 '.hme-hr{border:0;border-top:1px solid rgba(255,255,255,.18);margin:18px 0}.hme-sp{height:28px}'+
 '.hme-note{display:flex;gap:10px;align-items:flex-start;margin:12px 0;padding:12px 14px;border-radius:14px;border:1px solid rgba(57,255,122,.45);background:rgba(57,255,122,.08);line-height:1.55}.hme-note.t-y{border-color:rgba(255,210,63,.5);background:rgba(255,210,63,.09)}.hme-note.t-r{border-color:rgba(255,93,108,.55);background:rgba(255,93,108,.1)}.hme-note.t-b{border-color:rgba(79,179,255,.5);background:rgba(79,179,255,.1)}.hme-ni{font-size:22px;line-height:1.2}.hme-nt{flex:1}'+
 '.hme-ph{padding:30px;border:2px dashed rgba(255,255,255,.25);border-radius:16px;text-align:center;opacity:.7}';
var ecss='html.hme-on .hme-x{opacity:.35!important;outline:2px dashed #ff5d6c!important;outline-offset:2px}'+
 'html.hme-on.hme-m-edit [data-hk]:not(.hme-ui *){cursor:pointer}html.hme-on.hme-m-edit [data-hk]:hover{outline:1px dashed rgba(255,210,63,.7);outline-offset:1px}'+
 '[contenteditable=true]{outline:2px solid #FFD23F!important;outline-offset:3px;background:rgba(255,210,63,.07);cursor:text!important}'+
 '.hme-ui,.hme-ui *{box-sizing:border-box;font-family:Heebo,Rubik,system-ui,sans-serif!important;letter-spacing:0!important;text-align:right}'+
 '#hmeBox{position:fixed;z-index:2147483000;pointer-events:none;border:2.5px solid #FFD23F;border-radius:8px;box-shadow:0 0 0 9999px rgba(0,0,0,.18),0 0 18px rgba(255,210,63,.45);transition:all .12s}'+
 '#hmeBox b{position:absolute;top:-24px;right:-2px;background:#FFD23F;color:#241700;font:800 12px/1 Heebo,sans-serif;padding:5px 8px;border-radius:7px 7px 0 7px;white-space:nowrap}'+
 '#hmeBar{position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:2147483001;display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:18px;background:#0d1a14;border:1px solid #FFD23F;box-shadow:0 14px 40px rgba(0,0,0,.6);color:#fff;direction:rtl}'+
 '#hmeBar .r{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}#hmeBar .r::-webkit-scrollbar{display:none}'+
 '#hmeBar button{flex:none;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:52px;padding:6px 6px 5px;border-radius:12px;border:0;background:#1b2e24;color:#fff;font:700 11px/1.1 Heebo,sans-serif;cursor:pointer}'+
 '#hmeBar button span{font-size:18px;line-height:1.1}#hmeBar button:disabled{opacity:.3}#hmeBar button.y{background:#FFD23F;color:#241700}#hmeBar button.g{background:#2fbf71;color:#04210f}'+
 '#hmeBar .t{display:flex;align-items:center;gap:8px;font:800 13px/1.2 Heebo,sans-serif;color:#FFD23F;padding:0 4px}#hmeBar .t small{color:#9fb8aa;font-weight:600}'+
 '#hmeBar .dr{touch-action:none;cursor:grab;background:#2b4a3a}'+
 '#hmeDlg{position:fixed;inset:0;z-index:2147483002;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);direction:rtl}'+
 '#hmeDlg .in{width:100%;max-width:480px;max-height:86vh;overflow:auto;background:#fff;color:#10241a;border-radius:20px 20px 0 0;padding:16px 16px calc(env(safe-area-inset-bottom,0px) + 16px)}'+
 '#hmeDlg h4{margin:0 0 10px;font:900 18px/1.2 Rubik,Heebo,sans-serif}#hmeDlg label{display:flex;flex-direction:column;gap:5px;margin:10px 0;font:700 14px/1.3 Heebo,sans-serif}'+
 '#hmeDlg input,#hmeDlg select,#hmeDlg textarea{min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid #c8d8ce;background:#f6faf7;color:#10241a;font:16px Heebo,sans-serif}'+
 '#hmeDlg .bs{display:flex;gap:8px;margin-top:14px}#hmeDlg .bs button,#hmeDlg .opt{min-height:46px;padding:0 16px;border-radius:13px;border:0;font:800 15px Heebo,sans-serif;cursor:pointer}'+
 '#hmeDlg .ok{flex:1;background:linear-gradient(180deg,#41DD8A,#24B56A);color:#03140B}#hmeDlg .no{background:#edf3ef;color:#2c4637}'+
 '#hmeDlg .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#hmeDlg .opt{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:78px;background:#eef6f1;color:#10241a;font-size:13px}#hmeDlg .opt span{font-size:26px}'+
 '#hmeDlg .hint{font-size:12.5px;color:#5b7366;margin:4px 0 0}#hmeDlg .up{display:flex;gap:8px}#hmeDlg .up>*{flex:1}'+
 '#hmeToast{position:fixed;left:0;right:0;top:12px;margin:auto;width:max-content;max-width:90%;z-index:2147483003;padding:9px 16px;border-radius:12px;background:#0d1a14;border:1px solid #FFD23F;color:#fff;font:700 14px Heebo,sans-serif;direction:rtl}'+
 '.hme-drag{opacity:.85;outline:3px solid #2fbf71!important;box-shadow:0 12px 30px rgba(0,0,0,.5)!important;position:relative;z-index:5}';
function addCss(t,id){if(D.getElementById(id))return;var s=D.createElement('style');s.id=id;s.textContent=t;(D.head||D.documentElement).appendChild(s)}

/* ---------- הפעלה ---------- */
function boot(){stamp();addCss(css,'hmeCss');apply();
  if(!EDIT){var re=function(){try{apply()}catch(e){}};addEventListener('storage',function(e){if(e.key==='hamama-content')re()});addEventListener('hamama-content',re);return}
  addCss(ecss,'hmeCss2');D.documentElement.classList.add('hme-on');Editor()}
W.HMEDOC={reapply:function(){try{if(SEL&&SEL.ce)return;apply();reSel()}catch(e){}},deselect:function(){desel()},doc:DOC};

/* ======================= עורך ======================= */
var SEL=null,HUBM=null;
function reSel(){if(SEL){var el=find(SEL.hk);if(el){SEL.el=el;showBox()}else desel()}}
function desel(){SEL=null;var b=D.getElementById('hmeBox');if(b)b.remove();var t=D.getElementById('hmeBar');if(t)t.remove()}
function cur(){var v=getV(),d=(v.dom&&v.dom[DOC])||{};return JSON.parse(JSON.stringify(d))}
function save(d){['e','o','n'].forEach(function(k){if(d[k]&&!Object.keys(d[k]).length)delete d[k]});hub().change(DOC,Object.keys(d).length?d:null);apply();reSel()}
function hub(){return HUBM}
function label(el){var hk=el.getAttribute('data-hk')||'';if(hk.indexOf('n:')===0){var d=cur(),b=(d.n&&d.n[hk.slice(2)]||{}).b||{};return {h:'כותרת',p:'פסקה',img:'תמונה',vid:'סרטון',btn:'כפתור',hr:'קו מפריד',sp:'רווח',note:'תיבת הודעה'}[b.k]||'בלוק חדש'}
  var t=el.tagName;return /^H[1-6]$/.test(t)?'כותרת':t==='P'?'פסקה':t==='A'?'קישור / כפתור':t==='IMG'?'תמונה':t==='LI'?'שורה ברשימה':(t==='UL'||t==='OL')?'רשימה':t==='BUTTON'?'כפתור':t==='FIGURE'?'תמונה':t==='SECTION'?'אזור':/^(SPAN|B|STRONG|SMALL|EM|I|LABEL)$/.test(t)?'טקסט':'קטע'}
function textOk(el){if(el.querySelector('img,svg,video,iframe,canvas,input,select,textarea,button'))return false;var ok=true;[].forEach.call(el.querySelectorAll('*'),function(c){if(BLOCK.test(c.tagName))ok=false});return ok&&!!el.textContent.trim()}
function imgOf(el){if(el.tagName==='IMG')return el;var ims=el.querySelectorAll('img');return ims.length===1&&el.getBoundingClientRect().height<700?ims[0]:null}
function linkOf(el){var a=el.tagName==='A'?el:el.closest('a');return a&&a.getAttribute('data-hk')?a:null}
function isRoot(el){return IS_MAIN?(el.id&&ROOTS.indexOf(el.id)>=0):el===D.body}
function selectable(el){if(!el||!el.closest||el.closest(NOEDIT))return null;el=el.closest('[data-hk]');if(!el||isRoot(el))return null;return el}
function toast(t,ms){var e=D.getElementById('hmeToast');if(!e){e=D.createElement('div');e.id='hmeToast';e.className='hme-ui';D.body.appendChild(e)}e.textContent=t;e.hidden=false;clearTimeout(e._t);e._t=setTimeout(function(){e.hidden=true},ms||2200)}
function showBox(){var el=SEL&&SEL.el;if(!el)return;var b=D.getElementById('hmeBox');if(!b){b=D.createElement('div');b.id='hmeBox';b.className='hme-ui';b.innerHTML='<b></b>';D.body.appendChild(b)}
  var r=el.getBoundingClientRect();b.style.cssText='top:'+(r.top-3)+'px;left:'+(r.left-3)+'px;width:'+(r.width+6)+'px;height:'+(r.height+6)+'px';b.firstChild.textContent=label(el)+(el.classList.contains('hme-x')?' · מוסתר':'')}
function bar(){var el=SEL.el,hk=SEL.hk,isN=hk.indexOf('n:')===0,d=cur(),e=(d.e||{})[hk]||{},nb=isN?((d.n||{})[hk.slice(2)]||{}).b||{}:null,im=isN?(nb.k==='img'):!!imgOf(el),ln=isN?(nb.k==='btn'):!!linkOf(el),
  tx=isN?/^(h|p|btn|note)$/.test(nb.k):textOk(el),vd=isN&&nb.k==='vid',p=el.parentElement,sib=p?[].filter.call(p.children,function(c){return c.hasAttribute('data-hk')}):[],ix=sib.indexOf(el),
  mod=isN||e.h!=null||e.s!=null||e.l!=null||e.x,canP=!!(p&&p.hasAttribute('data-hk')&&!isRoot(p)&&!p.closest(NOEDIT));
  var t=D.getElementById('hmeBar');if(!t){t=D.createElement('div');t.id='hmeBar';t.className='hme-ui';D.body.appendChild(t)}
  var B=function(a,ic,lb,on,cls){return '<button type="button" data-a="'+a+'"'+(on?'':' disabled')+(cls?' class="'+cls+'"':'')+'><span>'+ic+'</span>'+lb+'</button>'};
  if(SEL.ce){t.innerHTML='<div class="t">✏️ עורכים טקסט <small>B = הדגשה בבחירת טקסט</small></div><div class="r">'+B('bold','<b>B</b>','הדגשה',1)+B('link','🔗','קישור בטקסט',1)+B('cancel','✕','ביטול',1)+B('done','✓','סיום',1,'g')+'</div>';return}
  t.innerHTML='<div class="t">'+label(el)+(mod?' <small>· נערך</small>':'')+(el.classList.contains('hme-x')?' <small>· מוסתר</small>':'')+'</div><div class="r">'+
   B('text','✏️','טקסט',tx)+B('img','🖼️','תמונה',im)+B('vid','🎬','סרטון',vd)+B('link','🔗','קישור',ln)+B('drag','⠿','גרירה',sib.length>1,'dr')+B('up','⬆️','למעלה',ix>0)+B('down','⬇️','למטה',ix>=0&&ix<sib.length-1)+
   B('add','➕','הוספה',1,'y')+B('parent','⤴','כל הקטע',canP)+(isN?B('del','🗑️','מחיקה',1):B('hide',el.classList.contains('hme-x')?'👁️':'🙈',el.classList.contains('hme-x')?'הצגה':'הסתרה',1))+B('reset','↺','למקור',mod&&!isN)+B('close','✕','סגירה',1)+'</div>'}
function pick(el){if(SEL&&SEL.ce)return;var p=D.getElementById('hmeDlg');if(p)return;SEL={el:el,hk:el.getAttribute('data-hk')};showBox();bar();try{hub().selected(DOC,label(el))}catch(e){}}
function setE(hk,f,v){var d=cur();d.e=d.e||{};var e=d.e[hk]||{};if(v==null||v===false||v==='')delete e[f];else e[f]=v;if(Object.keys(e).length)d.e[hk]=e;else delete d.e[hk];save(d)}
function setN(id,f,v){var d=cur();if(d.n&&d.n[id]){d.n[id].b[f]=v;save(d)}}
function order(p){var d=cur();d.o=d.o||{};d.o[p.getAttribute('data-hk')]=[].filter.call(p.children,function(c){return c.hasAttribute('data-hk')}).map(function(c){return c.getAttribute('data-hk')});save(d)}
function dlg(title,body,okT){return new Promise(function(res){var w=D.createElement('div');w.id='hmeDlg';w.className='hme-ui';w.innerHTML='<div class="in"><h4>'+esc(title)+'</h4>'+body+(okT===false?'<div class="bs"><button type="button" class="no" data-x>סגירה</button></div>':'<div class="bs"><button type="button" class="no" data-x>ביטול</button><button type="button" class="ok" data-ok>'+esc(okT||'אישור')+'</button></div>')+'</div>';
  D.body.appendChild(w);var close=function(v){w.remove();res(v)};
  w.addEventListener('click',function(e){if(e.target===w||e.target.closest('[data-x]'))close(null);else if(e.target.closest('[data-ok]')){var o={};[].forEach.call(w.querySelectorAll('[name]'),function(i){o[i.name]=i.type==='checkbox'?i.checked:i.value});close(o)}else{var op=e.target.closest('[data-v]');if(op)close({v:op.dataset.v})}});
  w.addEventListener('change',function(e){if(e.target.type==='file'&&e.target.files&&e.target.files[0])close({file:e.target.files[0]})});
  var f=w.querySelector('input:not([type=file]),textarea');if(f)setTimeout(function(){f.focus()},60);W.__hmeDlgClose=close;w.__close=close})}
function fileUp(f){if(!f)return Promise.resolve(null);if(f.size>50*1024*1024){toast('הקובץ גדול מ־50MB');return Promise.resolve(null)}toast('מעלה… '+f.name,60000);
  return hub().upload(f).then(function(u){toast('✓ הקובץ הועלה');return u}).catch(function(e){toast('ההעלאה נכשלה: '+(e&&e.message||e));return null})}
function mediaAsk(kind,cur0){var img=kind==='img';
  var body='<div class="up"><label class="opt"><input type="file" accept="'+(img?'image/*':'video/mp4,video/webm,video/quicktime')+'" style="position:absolute;width:1px;height:1px;opacity:0"><span>'+(img?'📷':'📹')+'</span>'+(img?'העלאת תמונה מהמכשיר':'העלאת סרטון מהמכשיר')+'</label></div><label>'+(img?'או קישור לתמונה':'או קישור (YouTube, Vimeo או קובץ MP4)')+'<input name="u" dir="ltr" placeholder="https://…" value="'+esc(cur0||'')+'"></label>'+(img?'':'<p class="hint">סרטון מהמכשיר: עד 50MB. סרטון ארוך עדיף להעלות ל־YouTube (גם כ"לא רשום") ולהדביק כאן את הקישור.</p>');
  return dlg(img?'בחירת תמונה':'בחירת סרטון',body,'שימוש בקישור').then(function(o){if(!o)return null;if(o.file)return fileUp(o.file);var u=String(o.u||'').trim();if(!u)return null;if(!(img?safeUrl(u):(vidEmbed(u)||safeUrl(u)))){toast('הקישור לא תקין');return null}return u})}
function addAsk(){var O=[['h','🔠','כותרת'],['p','📝','פסקה'],['img','🖼️','תמונה'],['vid','🎬','סרטון'],['btn','🔘','כפתור / קישור'],['note','💡','תיבת הודעה'],['hr','➖','קו מפריד'],['sp','↕️','רווח']];
  return dlg('מה להוסיף מתחת לרכיב?','<div class="grid">'+O.map(function(o){return '<button type="button" class="opt" data-v="'+o[0]+'"><span>'+o[1]+'</span>'+o[2]+'</button>'}).join('')+'</div><p class="hint">הבלוק החדש נוסף מתחת לרכיב שבחרתם. אחר כך אפשר לגרור אותו למקום אחר.</p>',false).then(function(o){return o&&o.v})}
function doAction(a){var el=SEL.el,hk=SEL.hk,isN=hk.indexOf('n:')===0,id=hk.slice(2);
  if(a==='close'){desel();return}
  if(a==='parent'){var p=el.parentElement;while(p&&!p.hasAttribute('data-hk'))p=p.parentElement;if(p&&!isRoot(p)){desel();pick(p)}return}
  if(a==='up'||a==='down'){var p2=el.parentElement,sib=[].filter.call(p2.children,function(c){return c.hasAttribute('data-hk')}),i=sib.indexOf(el),j=a==='up'?i-1:i+1;if(j<0||j>=sib.length)return;
    if(a==='up')p2.insertBefore(el,sib[j]);else p2.insertBefore(el,sib[j].nextSibling);order(p2);return}
  if(a==='hide'){setE(hk,'x',el.classList.contains('hme-x')?null:1);return}
  if(a==='reset'){var d=cur();if(d.e)delete d.e[hk];save(d);toast('הרכיב חזר למקור');return}
  if(a==='del'){var d2=cur();if(d2.n)delete d2.n[id];Object.keys(d2.o||{}).forEach(function(k){d2.o[k]=d2.o[k].filter(function(x){return x!==hk})});Object.keys(d2.n||{}).forEach(function(k){if(d2.n[k].a===hk)d2.n[k].a=d2.n[id]&&d2.n[id].a||''});desel();save(d2);return}
  if(a==='text'){SEL.before=el.innerHTML;if(isN&&el.querySelector('.hme-nt'))SEL.ceEl=el.querySelector('.hme-nt');else SEL.ceEl=el;SEL.ce=true;SEL.ceEl.contentEditable='true';SEL.ceEl.focus();try{var r=D.createRange();r.selectNodeContents(SEL.ceEl);r.collapse(false);var s=W.getSelection();s.removeAllRanges();s.addRange(r)}catch(x){}bar();return}
  if(a==='bold'){try{D.execCommand('bold')}catch(x){}return}
  if(a==='cancel'){SEL.ceEl.contentEditable='false';el.innerHTML=SEL.before;SEL.ce=false;bar();return}
  if(a==='done'){var ce=SEL.ceEl,h=clean(ce.innerHTML);ce.contentEditable='false';SEL.ce=false;if(isN)setN(id,'h',h);else if(h!==clean(SEL.before)){el.innerHTML=SEL.before;setE(hk,'h',h)}else bar();return}
  if(a==='link'&&SEL.ce){dlg('קישור בטקסט','<label>כתובת<input name="u" dir="ltr" placeholder="https://… או #home"></label><p class="hint">קודם מסמנים את המילים, ואז מוסיפים קישור.</p>').then(function(o){if(o&&safeUrl(o.u)){SEL.ceEl.focus();try{D.execCommand('createLink',false,safeUrl(o.u))}catch(x){}}});return}
  if(a==='link'){var ln=isN?null:linkOf(el),c0=isN?(cur().n[id].b.l||''):(ln.getAttribute('href')||'');
    dlg('לאן הקישור מוביל','<label>כתובת<input name="u" dir="ltr" value="'+esc(c0)+'" placeholder="https://… או #practice"></label><p class="hint">עמוד בקמפוס מתחיל ב־# (למשל #practice-elec, #lab, #campus). טלפון: tel:0500000000</p>').then(function(o){if(!o)return;var u=safeUrl(o.u);if(!u){toast('הקישור לא תקין');return}
      if(isN)setN(id,'l',u);else setE(ln.getAttribute('data-hk'),'l',u)});return}
  if(a==='img'){var im=isN?null:imgOf(el);mediaAsk('img',isN?cur().n[id].b.s:'').then(function(u){if(!u)return;if(isN)setN(id,'s',u);else setE(hk,'s',u)});return}
  if(a==='vid'){mediaAsk('vid',cur().n[id].b.v).then(function(u){if(u)setN(id,'v',u)});return}
  if(a==='add'){addAsk().then(function(k){if(!k)return;var mk=function(b){var d3=cur(),nid=Date.now().toString(36)+Math.random().toString(36).slice(2,5),p3=el.parentElement;while(p3&&!p3.hasAttribute('data-hk'))p3=p3.parentElement;if(!p3)return;
        d3.n=d3.n||{};d3.n[nid]={p:p3.getAttribute('data-hk'),a:el.parentElement===p3?hk:'',b:b};
        if(d3.o&&d3.o[p3.getAttribute('data-hk')]){var L=d3.o[p3.getAttribute('data-hk')],at=L.indexOf(hk);L.splice(at<0?L.length:at+1,0,'n:'+nid)}
        save(d3);var ne=find('n:'+nid);if(ne){desel();pick(ne);ne.scrollIntoView({block:'center',behavior:'smooth'});if(/^(h|p|note|btn)$/.test(k))setTimeout(function(){doAction('text')},250)}};
      if(k==='img')mediaAsk('img','').then(function(u){if(u)mk({k:'img',s:u})});
      else if(k==='vid')mediaAsk('vid','').then(function(u){if(u)mk({k:'vid',v:u})});
      else if(k==='btn')dlg('כפתור חדש','<label>הטקסט על הכפתור<input name="h" value="לפרטים"></label><label>לאן הוא מוביל<input name="l" dir="ltr" placeholder="https://… או #practice"></label>').then(function(o){if(o&&o.h){if(o.l&&!safeUrl(o.l)){toast('הקישור לא תקין');return}mk({k:'btn',h:esc(o.h),l:safeUrl(o.l)})}});
      else if(k==='note')dlg('תיבת הודעה','<label>אייקון<input name="i" value="💡" maxlength="4"></label><label>צבע<select name="t"><option value="g">ירוק</option><option value="y">צהוב</option><option value="r">אדום</option><option value="b">כחול</option></select></label><label>טקסט<textarea name="h" rows="3"></textarea></label>').then(function(o){if(o&&o.h)mk({k:'note',i:o.i,t:o.t,h:esc(o.h).replace(/\n/g,'<br>')})});
      else mk({k:k})});return}}
/* גרירה: מחזיקים את ⠿ ומזיזים את האצבע למעלה או למטה */
function dragStart(ev){var el=SEL.el,p=el.parentElement;if(!p)return;ev.preventDefault();var btn=ev.target.closest('button');try{btn.setPointerCapture(ev.pointerId)}catch(x){}
  el.classList.add('hme-drag');toast('גוררים: מזיזים את האצבע למעלה או למטה ומשחררים',3000);var moved=false,lastY=ev.clientY,sc=null;
  var mv=function(e){var y=e.clientY;lastY=y;var sib=[].filter.call(p.children,function(c){return c!==el&&c.hasAttribute('data-hk')&&c.offsetParent!==null});
    for(var i=0;i<sib.length;i++){var r=sib[i].getBoundingClientRect();if(y>r.top&&y<r.bottom){var mid=r.top+r.height/2,before=el.compareDocumentPosition(sib[i])&Node.DOCUMENT_POSITION_FOLLOWING;
        if(before&&y>mid){p.insertBefore(el,sib[i].nextSibling);moved=true}else if(!before&&y<mid){p.insertBefore(el,sib[i]);moved=true}break}}
    showBox();var H=innerHeight;clearInterval(sc);if(y<70||y>H-150)sc=setInterval(function(){W.scrollBy(0,lastY<70?-12:12);showBox()},30)};
  var up=function(){btn.removeEventListener('pointermove',mv);btn.removeEventListener('pointerup',up);btn.removeEventListener('pointercancel',up);clearInterval(sc);el.classList.remove('hme-drag');if(moved)order(p);else showBox()};
  btn.addEventListener('pointermove',mv);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up)}
function Editor(){
  if(IS_MAIN){HUBM=W.HMED=MainHub()}else{HUBM=HUB;HUB.register(DOC,W.HMEDOC)}
  D.addEventListener('click',function(e){var t=e.target;if(t.closest&&t.closest('#hmeBar')){var b=t.closest('button[data-a]');if(b&&!b.disabled)doAction(b.dataset.a);e.preventDefault();return}
    if(t.closest&&t.closest('.hme-ui'))return;
    if(hub().mode!=='edit')return;
    if(IS_MAIN&&t.closest&&t.closest('nav[aria-label="ניווט ראשי"],header,.appbar,#abBack,#abHome,#auth,#tour,#intro'))return;
    if(SEL&&SEL.ce){if(SEL.ceEl.contains(t))return;doAction('done')}
    var el=selectable(t);e.preventDefault();e.stopPropagation();if(!el){desel();return}
    if(SEL&&SEL.el===el)return;desel();pick(el);try{hub().deselectOthers(DOC)}catch(x){}},true);
  ['submit','dblclick'].forEach(function(ev){D.addEventListener(ev,function(e){if(hub().mode==='edit'&&!(e.target.closest&&e.target.closest('.hme-ui'))){e.preventDefault();e.stopPropagation()}},true)});
  D.addEventListener('pointerdown',function(e){var b=e.target.closest&&e.target.closest('#hmeBar button[data-a="drag"]');if(b&&!b.disabled&&SEL)dragStart(e)},true);
  D.addEventListener('keydown',function(e){if(SEL&&SEL.ce&&e.key==='Enter'&&!e.shiftKey&&/^H[1-6]$/.test(SEL.ceEl.tagName)){e.preventDefault();doAction('done')}if(e.key==='Escape'){if(SEL&&SEL.ce)doAction('cancel');else desel()}},true);
  addEventListener('scroll',function(){if(SEL)showBox()},true);addEventListener('resize',function(){if(SEL)showBox()});
  setInterval(function(){if(SEL){if(!D.contains(SEL.el))reSel();else showBox()}},400)}

/* ---------- מרכז העריכה בדף הקמפוס: מדבר עם אפליקציית הניהול ---------- */
function MainHub(){var ADM=location.protocol+'//'+location.hostname.replace(/^bis\./,'admin.'),docs={main:W.HMEDOC},ups={},H;
  var okOrigin=function(o){return o===ADM||/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o)};
  var post=function(m){try{W.parent.postMessage(m,'*')}catch(e){}};
  var frameDocs=function(){var out=[];[].forEach.call(D.querySelectorAll('#frames iframe'),function(f){try{var w=f.contentWindow;if(w&&w.HMEDOC)out.push(w)}catch(e){}});return out};
  var reapplyAll=function(){W.__hmPreview=H.draft;Object.keys(docs).forEach(function(k){try{docs[k].reapply()}catch(e){}});frameDocs().forEach(function(w){try{w.HMEDOC.reapply();w.dispatchEvent(new w.CustomEvent('hamama-content'))}catch(e){}});try{W.dispatchEvent(new CustomEvent('hamama-content'))}catch(e){}};
  H={draft:null,mode:'edit',
    register:function(doc,api){docs[doc]=api},
    change:function(doc,d){var v=H.draft=H.draft||{};v.dom=v.dom||{};if(d)v.dom[doc]=d;else delete v.dom[doc];if(!Object.keys(v.dom).length)delete v.dom;W.__hmPreview=v;post({hmed:'draft',dom:v.dom||null})},
    selected:function(doc,l){post({hmed:'sel',doc:doc,l:l})},
    deselectOthers:function(doc){Object.keys(docs).forEach(function(k){if(k!==doc)try{docs[k].deselect()}catch(e){}})},
    upload:function(file){return new Promise(function(res,rej){var id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);ups[id]={res:res,rej:rej};post({hmed:'upload',id:id,file:file,name:file.name,type:file.type})})}};
  addEventListener('message',function(e){var m=e.data;if(!m||!m.hmed||!okOrigin(e.origin))return;
    if(m.hmed==='init'||m.hmed==='set'){H.draft=m.v||{};reapplyAll()}
    else if(m.hmed==='mode'){H.mode=m.m;D.documentElement.classList.toggle('hme-m-edit',m.m==='edit');if(m.m!=='edit')Object.keys(docs).forEach(function(k){try{docs[k].deselect()}catch(x){}})}
    else if(m.hmed==='go'){location.hash=m.h;W.scrollTo(0,0)}
    else if(m.hmed==='uploaded'&&ups[m.id]){ups[m.id].res(m.url);delete ups[m.id]}
    else if(m.hmed==='uploadErr'&&ups[m.id]){ups[m.id].rej(m.err||'שגיאה');delete ups[m.id]}});
  D.documentElement.classList.add('hme-m-edit');
  addEventListener('hashchange',function(){post({hmed:'nav',h:location.hash.slice(1),t:D.title});Object.keys(docs).forEach(function(k){try{docs[k].deselect()}catch(x){}})});
  setTimeout(function(){post({hmed:'ready',h:location.hash.slice(1)})},50);
  return H}
if(D.readyState==='loading'&&!IS_MAIN)D.addEventListener('DOMContentLoaded',boot);else boot();
})();
