(function(){
  "use strict";
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  const synth=window.speechSynthesis;
  // Safari can return an empty voice list until its speech engine has warmed up.
  const appleTouch = /iPad|iPhone|iPod|Macintosh/i.test(window.navigator?.userAgent || "");
  const warmupDeadline = Date.now() + (appleTouch ? 4500 : 1500);
  const femaleVoice = /sin[ -]?ji|hiu[ -]?(maan|gaai)|曉曼|曉佳|樂怡|lok[ -]?yi|female|woman/i;
  const maleVoice = /wan[ -]?lung|雲龍|\bmale\b|\bman\b/i;
  let spoken = false;
  let context, assets, sequence=0, sources=[], active=null, watchdog=0;
  const digits="零一二三四五六七八九";
  const number=n=>n===100?"一百":n<10?digits[n]:((n<20?"":digits[Math.floor(n/10)])+"十"+(n%10?digits[n%10]:""));
  const question=q=>number(q.a)+(q.op==="add"?"加":"減")+number(q.b)+"，等於幾多呀？";
  function localVoice(preferredOnly=false){
    try {
      return synth?.getVoices().filter(v=>v.localService===true&&
        (/^(yue(?:-|$)|zh[-_]HK(?:-|$))/i.test(v.lang)||/Cantonese|Sin[- ]?ji/i.test(v.name)) &&
        !maleVoice.test(voiceName(v)) && (!preferredOnly||femaleVoice.test(voiceName(v))))
        .sort((a,b)=>quality(b)-quality(a))[0];
    } catch { return undefined; }
  }
  const voiceName=v=>(v.name || "") + " " + (v.voiceURI || "");
  function quality(v){
    const name = voiceName(v);
    return (femaleVoice.test(name)?30:0)+(/premium/i.test(name)?8:/enhanced/i.test(name)?6:0)
      + (/sin[ -]?ji/i.test(name)?2:0) + (v.default?1:0);
  }
  function waitForVoice(ticket,deadline,preferredOnly=false){
    return new Promise(resolve=>{
      let poll;
      const check=()=>{
        const v=ticket===sequence?localVoice(preferredOnly):undefined;
        if(v||ticket!==sequence||Date.now()>=deadline){
          clearTimeout(poll);
          synth.removeEventListener?.("voiceschanged",check);
          resolve(v);
        }else{
          clearTimeout(poll);
          poll=setTimeout(check,100);
        }
      };
      synth.addEventListener?.("voiceschanged",check);
      check();
    });
  }
  function stop(){
    sequence++;
    clearTimeout(watchdog);
    sources.forEach(s=>{try{s.stop();}catch{}});
    sources=[];
    if(active){active=null;try{synth.cancel();}catch{}}
  }
  function prepareAudio(){
    if(!AudioCtx)return Promise.reject(Error("No Web Audio"));
    if(!context)context=new AudioCtx();
    // Call resume within the tap, even if the device voice is about to be tried first.
    return context.state==="running"?Promise.resolve():context.resume();
  }
  function getAssets(){
    return assets??=Promise.all([
      fetch("cantonese.json?v=3").then(r=>{if(!r.ok)throw Error("Audio index");return r.json();}),
      fetch("cantonese.mp3?v=2").then(r=>{if(!r.ok)throw Error("Audio track");return r.arrayBuffer();})
        .then(raw=>new Promise((resolve,reject)=>context.decodeAudioData(raw,resolve,reject)))
    ]).catch(error=>{assets=null;throw error;});
  }
  async function bundled(q,ticket,onStatus,ready){
    try{
      await ready;
      if(ticket!==sequence)return;
      const [map,buffer]=await getAssets();
      if(ticket!==sequence)return;
      const clips=[String(q.a),q.op,String(q.b),"ask"].map(k=>map[k]);
      if(clips.some(x=>!x))throw Error("Missing audio");
      let when=context.currentTime+.035;
      for(const [i,[offset,duration]] of clips.entries()){
        const source=context.createBufferSource(), envelope=context.createGain();
        source.buffer=buffer;source.connect(envelope);envelope.connect(context.destination);
        envelope.gain.setValueAtTime(0,when);
        envelope.gain.linearRampToValueAtTime(1,when+.004);
        envelope.gain.setValueAtTime(1,when+duration-.008);
        envelope.gain.linearRampToValueAtTime(0,when+duration);
        source.start(when,offset,duration);
        // Keep both numbers and the operator together; pause once before the question ending.
        when+=duration+[.025,.025,.13,0][i];
        sources.push(source);
      }
      sources[sources.length-1].onended=()=>{if(ticket===sequence){sources=[];onStatus("");}};
    }catch{if(ticket===sequence)onStatus("未能播放，請撳掣重試。");}
  }
  async function play(q,onStatus){
    stop();
    const ticket=sequence;
    onStatus("讀緊…");
    let ready;
    try{ready=prepareAudio();}catch(error){ready=Promise.reject(error);}
    ready.catch(()=>{});
    const fallback=()=>bundled(q,ticket,onStatus,ready);
    let cantonese=localVoice();
    if(!cantonese&&synth&&window.SpeechSynthesisUtterance&&!spoken){
      // Leave Safari time to load the same voice it uses on later questions.
      const deadline=Math.max(warmupDeadline,Date.now()+(appleTouch?1500:0));
      if(Date.now()<deadline){
        onStatus("準備廣東話語音…");
        cantonese=await waitForVoice(ticket,deadline);
      }
    }
    if(ticket!==sequence)return;
    if(!cantonese||!window.SpeechSynthesisUtterance){fallback();return;}
    onStatus("讀緊…");
    const u=new SpeechSynthesisUtterance(question(q));
    active=u;
    u.lang=cantonese.lang;u.voice=cantonese;u.rate=.9;
    function fallBackOnce(){
      if(ticket!==sequence||active!==u)return;
      active=null;
      clearTimeout(watchdog);
      try{synth.cancel();}catch{}
      fallback();
    }
    u.onstart=()=>{if(ticket===sequence&&active===u){spoken=true;clearTimeout(watchdog);}};
    u.onend=()=>{if(ticket===sequence&&active===u){spoken=true;active=null;clearTimeout(watchdog);onStatus("");}};
    u.onerror=event=>{
      if(event?.error!=="not-allowed"){fallBackOnce();return;}
      if(ticket===sequence&&active===u){
        active=null;clearTimeout(watchdog);
        onStatus("請撳「再聽一次」播放。");
      }
    };
    watchdog=setTimeout(fallBackOnce,spoken?1800:4500);
    try{synth.speak(u);}catch{fallBackOnce();}
  }
  if(synth) localVoice();
  // Prefer a real tap after Safari has discovered the voice. This avoids the
  // user-gesture restriction on Safari's first speech-synthesis request.
  if(appleTouch&&synth&&window.SpeechSynthesisUtterance&&!localVoice(true)){
    const launch=document.querySelector("#launch button[type='submit']");
    if(launch){
      const label=launch.textContent;
      launch.disabled=true;
      launch.textContent="Getting Cantonese voice ready…";
      waitForVoice(sequence,warmupDeadline,true).finally(()=>{
        launch.disabled=false;
        launch.textContent=label;
      });
    }
  }
  window.NumberQuestVoice={play,stop};
})();
