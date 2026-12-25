(function () {
  "use strict";
  const COUNT = 10;
  const counters = [["⭐","star","stars"],["🌙","moon","moons"],["🚀","rocket","rockets"],["🪐","planet","planets"],
    ["🍓","strawberry","strawberries"],["🍭","lollipop","lollipops"],["🧇","waffle","waffles"],["🍕","pizza slice","pizza slices"],
    ["🧁","cupcake","cupcakes"],["🍪","cookie","cookies"]];
  const types = ["add","sub"];
  const levelNames = {easy:"Easy",medium:"Medium",hard:"Hard"};
  const skillNames = {mix:"Mixed",add:"Addition",sub:"Subtraction"};
  const levels = {easy:10,medium:30,hard:100};
  const signs = {add:"+",sub:"−"};
  const words = {add:"plus",sub:"minus"};
  const random = (min,max) => min + Math.floor(Math.random()*(max-min+1));
  const shuffled = list => {
    const a=list.slice();
    for(let i=a.length-1;i>0;i--){const j=random(0,i);[a[i],a[j]]=[a[j],a[i]];}
    return a;
  };
  function makeQuestion(level,skill){
    const op=types.includes(skill)?skill:types[random(0,types.length-1)];
    const n=levels[level]||levels.easy;
    let a,b,value;
    if(op==="add"){a=random(1,n);b=random(1,n);value=a+b;}
    else {a=random(2,n);b=random(1,a);value=a-b;}
    const choices=new Set([value]);
    const neighbors=shuffled([-4,-3,-2,-1,1,2,3,4]);
    for(const delta of neighbors){if(value+delta>=0)choices.add(value+delta);if(choices.size===4)break;}
    return {a,b,op,value,options:shuffled([...choices])};
  }
  function round(level,skill){
    const seen=new Set(), out=[];
    const ops=skill==="mix"?shuffled(Array.from({length:COUNT},(_,i)=>types[i%types.length])):Array(COUNT).fill(skill);
    for(const op of ops){
      for(let retry=0;;retry++){
        const q=makeQuestion(level,op),key=[q.a,q.op,q.b].join(":");
        if(!seen.has(key)||retry>=100){seen.add(key);out.push(q);break;}
      }
    }
    return out;
  }
  if(typeof module!=="undefined") module.exports={makeQuestion,round};
  if(typeof document==="undefined") return;
  const el = id => document.getElementById(id);
  const form=el("launch"), views=["setup","game","result"];
  const storeKey="number-quest-best-v2";
  const voice=window.NumberQuestVoice;
  const voiceStatus=msg=>{el("voice-status").textContent=msg;};
  let chimeContext, chime;
  function stopChime(){
    if(!chime)return;
    chime.gain.disconnect();chime=null;
  }
  // Original, short game cues. A gentle descending cue invites another try.
  function playCue(notes,volume){
    stopChime();
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try {
      const ctx=chimeContext||(chimeContext=new Audio());
      if(ctx.state!=="running")ctx.resume().catch(()=>{});
      const gain=ctx.createGain();gain.connect(ctx.destination);
      const playing=chime={gain};
      const now=ctx.currentTime+.01;
      notes.forEach((hz,i)=>{
        const osc=ctx.createOscillator(),envelope=ctx.createGain();
        const last=i===notes.length-1;
        const at=now+i*.075, end=at+(last?.18:.13);
        osc.type="sine";osc.frequency.value=hz;
        envelope.gain.setValueAtTime(0,at);
        envelope.gain.linearRampToValueAtTime(volume,at+.015);
        envelope.gain.linearRampToValueAtTime(0,end);
        osc.connect(envelope);envelope.connect(gain);
        osc.onended=()=>{osc.disconnect();envelope.disconnect();if(last&&chime===playing)stopChime();};
        osc.start(at);osc.stop(end+.01);
      });
    }catch{stopChime();}
  }
  function celebrate(){playCue([523.25,659.25,783.99],.15);}
  function retryCue(){playCue([392,329.63],.24);}
  function readCurrent(){stopChime();const q=state?.questions[state.index];if(q)voice.play(q,voiceStatus);}
  let scores={};
  try {const old=JSON.parse(localStorage.getItem(storeKey)||"{}");if(old&&typeof old==="object"&&!Array.isArray(old))scores=old;}catch{}
  let state=null;
  const settings=()=>({level:form.elements.level.value,skill:form.elements.skill.value});
  const key=({level,skill})=>level+":"+skill;
  function show(name){views.forEach(v=>el(v).hidden=v!==name);document.body.classList.toggle("playing",name==="game");}
  function bestText(cfg){
    const best=scores[key(cfg)];
    el("best").textContent=Number.isInteger(best)?"Best for "+levelNames[cfg.level]+" "+skillNames[cfg.skill].toLowerCase()+": "+best+" / "+COUNT+" first try":"No best score for this setting yet.";
  }
  function start(cfg){
    state={cfg,questions:round(cfg.level,cfg.skill),index:0,pictures:shuffled(counters),score:0,streak:0,peak:0,locked:false,answers:[],misses:[]};
    show("game");bestText(cfg);draw();
  }
  function draw(){
    const s=state,q=s.questions[s.index];
    s.locked=false;s.retried=false;
    el("progress").textContent="Question "+(s.index+1)+" of "+COUNT;
    refreshScore();
    const h=el("equation");h.textContent=q.a+" "+signs[q.op]+" "+q.b+" = ?";
    h.setAttribute("aria-label", q.a+" "+words[q.op]+" "+q.b+" equals what?");
    el("feedback").textContent="";el("next").hidden=true;
    el("answers").replaceChildren(...q.options.map(n=>{
      const b=document.createElement("button");b.type="button";b.className="answer";b.textContent=String(n);
      b.addEventListener("click",()=>answer(n,b));return b;
    }));
    drawStars(q);
    h.focus({preventScroll:true});
    readCurrent();
  }
  function drawStars(q){
    const helper=el("count-helper"), board=el("star-board"), tip=el("count-tip");
    helper.hidden=q.a+(q.op==="add"?q.b:0)>20;
    helper.open=!helper.hidden;
    board.replaceChildren();
    if(helper.hidden)return;
    const [picture,singular,plural]=state.pictures[state.index%counters.length];
    const label=n=>n===1?singular:plural;
    const group=(size,kind)=>{
      const stars=document.createElement("div");stars.className="star-group "+kind;
      for(let i=0;i<size;i++){
        const star=document.createElement(kind==="take-away"?"button":"span");
        star.className="count-star";star.textContent=picture;
        stars.append(star);
      }
      return stars;
    };
    if(q.op==="add"){
      tip.textContent="Count both groups of "+plural+" together.";
      const first=group(q.a,"first"),second=group(q.b,"second");
      first.setAttribute("aria-label",q.a+" "+label(q.a)+" in the first group");
      second.setAttribute("aria-label",q.b+" "+label(q.b)+" in the second group");
      for(const g of [first,second]){
        g.setAttribute("role","img");
        for(const star of g.children)star.setAttribute("aria-hidden","true");
      }
      const plus=document.createElement("span");plus.textContent="+";plus.className="star-plus";
      board.append(first,plus,second);
      return;
    }
    const stars=group(q.a,"take-away");
    let crossed=0;
    tip.textContent="Tap "+q.b+" "+label(q.b)+" to cross out. Then count what’s left.";
    for(const [i,star] of Array.from(stars.children).entries()){
      star.type="button";star.setAttribute("aria-label",singular+" "+(i+1));
      star.setAttribute("aria-pressed","false");
      star.addEventListener("click",()=>{
        const active=star.getAttribute("aria-pressed")==="true";
        if(!active&&crossed===q.b){
          tip.textContent="You’ve crossed out "+q.b+". Count what’s left.";
          return;
        }
        crossed+=active?-1:1;
        star.setAttribute("aria-pressed",String(!active));
        tip.textContent=crossed===q.b?"Now count what’s left.":crossed+" of "+q.b+" crossed out.";
      });
    }
    board.append(stars);
  }
  function refreshScore(){
    const s=state;el("score").textContent=s.score;el("streak").textContent=s.streak;
    el("steps").replaceChildren(...s.questions.map((_,i)=>{
      const x=document.createElement("span");x.className=i<s.answers.length?(s.answers[i]?"done":"miss"):i===s.index?"current":"";return x;
    }));
  }
  function answer(n,selected){
    const s=state;if(s.locked||selected.disabled)return;
    voice.stop();voiceStatus("");
    const q=s.questions[s.index], feedback=el("feedback");
    if(n!==q.value){
      if(!s.retried)s.misses.push(q);
      s.retried=true;s.streak=0;
      selected.classList.add("wrong");selected.disabled=true;
      selected.setAttribute("aria-label",selected.textContent+", incorrect, already tried");
      retryCue();
      feedback.textContent=feedback.textContent==="Good try! Pick another answer."
        ?"You’ve got this! Try again.":"Good try! Pick another answer.";
      refreshScore();
      Array.from(el("answers").children).find(b=>!b.disabled)?.focus({preventScroll:true});
      return;
    }
    s.locked=true;s.answers.push(!s.retried);
    if(!s.retried){s.score++;s.streak++;s.peak=Math.max(s.peak,s.streak);}
    for(const b of el("answers").children)b.disabled=true;
    selected.classList.add("correct");
    feedback.textContent=s.retried?"You got it! Nice work sticking with it.":"Correct! Great job!";
    celebrate();
    refreshScore();
    const next=el("next");next.textContent=s.index===COUNT-1?"See results":"Next question";next.hidden=false;next.focus({preventScroll:true});
  }
  function finish(){
    stopChime();voice.stop();voiceStatus("");
    const s=state;const k=key(s.cfg),isRecord=!Number.isInteger(scores[k])||s.score>scores[k];
    if(isRecord){scores[k]=s.score;try{localStorage.setItem(storeKey,JSON.stringify(scores));}catch{}}
    el("total").textContent=s.score+" / "+COUNT;
    el("resultMeta").textContent=(isRecord?"New personal best! ":"")+"Correct on the first try. Longest streak: "+s.peak+".";
    el("review").hidden=s.misses.length===0;
    el("mistakes").replaceChildren(...s.misses.map(q=>{const l=document.createElement("li");l.textContent=q.a+" "+signs[q.op]+" "+q.b+" = "+q.value;return l;}));
    bestText(s.cfg);show("result");el("finish").focus({preventScroll:true});
  }
  function back(){stopChime();voice.stop();voiceStatus("");show("setup");bestText(settings());form.querySelector("button").focus({preventScroll:true});}
  form.addEventListener("submit",e=>{e.preventDefault();start(settings());});
  form.addEventListener("change",()=>bestText(settings()));
  el("hear").addEventListener("click",readCurrent);
  el("quit").addEventListener("click",back);
  el("settings").addEventListener("click",back);
  el("replay").addEventListener("click",()=>start(state.cfg));
  el("next").addEventListener("click",()=>{if(!state?.locked)return;state.index++;if(state.index===COUNT)finish();else draw();});
  bestText(settings());
})();
