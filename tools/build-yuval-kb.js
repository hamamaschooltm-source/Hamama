/* בונה את מאגר הידע של יובל: public/yuval/kb.json
   מקורות: תקנות החשמל (law-index), שיעורים מכל הקורסים, בטיחות בעבודה, מאגרי השאלות (עם תשובה והסבר).
   הרצה: node tools/build-yuval-kb.js */
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'..');const P=R+'/public/apps/';
const out=[];let id=0;
const clean=s=>String(s==null?'':s).replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
function add(src,title,text,u){text=clean(text);if(text.length<25)return;const parts=[];while(text.length>1100){let k=text.lastIndexOf('. ',1000);if(k<500)k=1000;parts.push(text.slice(0,k+1));text=text.slice(k+1).trim()}parts.push(text);
  parts.forEach((x,i)=>out.push({i:id++,s:src,t:clean(title)+(parts.length>1?' ('+(i+1)+')':''),x:x,u:u||''}))}
function loose(src){const sc=new Proxy({},{has:(t,k)=>typeof k==='string'&&!(k in globalThis),get:(t,k)=>k===Symbol.unscopables?undefined:function(){return null}});return new Function('sc','with(sc){return ('+src+')}')(sc)}
function grabArr(s,start){const i=s.indexOf(start);if(i<0)return null;let j=i+start.length;while(s[j]!=='['&&s[j]!=='{')j++;const open=s[j],close=open==='['?']':'}';let d=0,q=null,esc=false;for(let k=j;k<s.length;k++){const c=s[k];if(q){if(esc)esc=false;else if(c==='\\')esc=true;else if(c===q)q=null;continue}if(c==='"'||c==="'"||c==='`'){q=c;continue}if(c===open)d++;else if(c===close){d--;if(!d)return s.slice(j,k+1)}}return null}
/* 1. תקנות החשמל */
const law=JSON.parse(fs.readFileSync(R+'/public/law/law-index.json','utf8'));
law.chunks.forEach(c=>{const reg=law.regs[c.r]||{};add('תקנות החשמל',(reg.t||'תקנות החשמל')+(c.n?' · תקנה '+c.n:'')+(c.h?' · '+c.h:'')+' (עמ׳ '+c.p+')',c.t,'#law')});
/* 2. שיעורים */
const COURSES=[['study','חשמלאי מוסמך','#practice-study'],['hamam','קורס חמ״מ','#practice-hamam'],['hvac','קירור ומיזוג אוויר','#practice-hvac'],['svc','מכשור אלקטרוני','#practice-svc']];
for(const [f,name,u] of COURSES){const s=fs.readFileSync(P+f+'.htm','utf8');const src=grabArr(s,'MODS=')||grabArr(s,'var MODS');if(!src){console.log('no MODS',f);continue}let M;try{M=loose(src)}catch(e){console.log('eval fail',f,e.message);continue}
  M.forEach(m=>(m.topics||[]).forEach(t=>{let x=[t.sum].concat(t.pts||[]);(t.sec||[]).forEach(z=>{x.push(z.h+':');x=x.concat(z.p||[])});(t.ex||[]).forEach(e=>x.push('דוגמה: '+e.q+' פתרון: '+e.a));if(t.tip)x.push('טיפ: '+t.tip);if(t.f)x.push(String(t.f));
    add('שיעור · '+name,m.t+' · '+t.t,x.filter(Boolean).join(' '),u)}))}
/* 3. בטיחות בעבודה */
{const s=fs.readFileSync(P+'campus.htm','utf8');const re=/<section class="sec" id="(s-[a-z]+)">([\s\S]*?)<\/section>/g;let m;while((m=re.exec(s))){const h=(m[2].match(/<h2>([\s\S]*?)<\/h2>/)||[])[1]||m[1];add('בטיחות בעבודה',h,m[2].replace(/<script[\s\S]*?<\/script>/g,''),'#campus')}}
/* 4. טיפים להכנה לוועדה */
{const s=fs.readFileSync(P+'vaada.htm','utf8');const t=grabArr(s,'var TIPS=');if(t){try{loose(t).forEach(x=>add('הכנה לוועדה',x[0],x[1],'#practice-vaada'))}catch(e){}}}
/* 5. מאגרי שאלות */
const QB=[['elec','חשמלאי מוסמך · חומרי לימוד','#practice-study'],['prac','תורת החשמל · מאגר','#practice-theory'],['mach','מכונות חשמל · מאגר','#practice-machines'],['inst','מתקני חשמל · מאגר','#practice-installations'],['vaada','הכנה לוועדה','#practice-vaada'],['hamam','קורס חמ״מ','#practice-hamam'],['hvac','קירור ומיזוג אוויר','#practice-hvac'],['svc','מכשור אלקטרוני','#practice-svc']];
const L='אבגד';let nq=0;
for(const [k,name,u] of QB){let j;try{j=JSON.parse(fs.readFileSync(R+'/admin-site/q/'+k+'.json','utf8'))}catch(e){continue}
  j.mods.forEach(m=>m.q.forEach((q,qi)=>{const img=/מופיעות באיור/.test(q[0]);const a=q[2];if(a==null||a<0)return;
    const txt=img?'':clean(q[0]);const opts=img?'':' תשובות: '+q[1].map((o,i)=>L[i]+'. '+clean(o)).join(' | ');
    const exp=clean(q[4]||'');if(img&&!exp)return;
    add('מאגר שאלות · '+name,m.t+' · שאלה '+(qi+1),(img?clean(q[0])+'. ':'שאלה: '+txt+opts+'. ')+'התשובה הנכונה: '+L[a]+(img?'':' ('+clean(q[1][a])+')')+'. '+(exp?'הסבר: '+exp:''),u);nq++}))}
fs.writeFileSync(R+'/public/yuval/kb.json',JSON.stringify({v:Date.now(),n:out.length,c:out}));
const by={};out.forEach(c=>by[c.s]=(by[c.s]||0)+1);console.log('chunks',out.length,'questions',nq,by,'size',(fs.statSync(R+'/public/yuval/kb.json').size/1024|0)+'KB');
