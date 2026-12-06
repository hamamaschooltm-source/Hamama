var soonMsg='האפשרות הזו תיפתח בקרוב. בינתיים אפשר להמשיך לעיין בחומרי הלימוד ובשאלות התרגול בקמפוס.';
fetch(FN,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk,apikey:PK},body:JSON.stringify(body)}).then(function(r){
  var ct=r.headers.get('content-type')||'';if(!r.ok||ct.indexOf('application/json')>=0)return r.json().then(function(){throw {msg:soonMsg}});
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
  return pump()}).then(function(){if(live){live.live=false;if(meta&&meta.src)live.src=meta.src;try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}if(ls(MK)==='auto')say(null,H.length-1)}else H.push({r:'assistant',sys:1,c:soonMsg});
    if(meta&&meta.cap&&meta.cap<1000&&meta.cap-meta.n<=3)H.push({r:'assistant',sys:1,c:'נשארו לך היום עוד '+(meta.cap-meta.n)+' שאלות.'})})
 .catch(function(e){if(live){live.live=false;live.c+='\n\n'+soonMsg}else H.push({r:'assistant',sys:1,c:(e&&e.msg)||soonMsg})})