(function () {
  "use strict";
  const COUNT = 10;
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
  function readCurrent(){const q=state?.questions[state.index];if(q)voice.play(q,voiceStatus);}
  let scores={};
  try {const old=JSON.parse(localStorage.getItem(storeKey)||"{}");if(old&&typeof old==="object"&&!Array.isArray(old))scores=old;}catch{}
  let state=null;
  const settings=()=>({level:form.elements.level.value,skill:form.elements.skill.value});
  const key=({level,skill})=>level+":"+skill;
  function show(name){views.forEach(v=>el(v).hidden=v!==name);}
  function bestText(cfg){
    const best=scores[key(cfg)];
    el("best").textContent=Number.isInteger(best)?"Best for "+levelNames[cfg.level]+" "+skillNames[cfg.skill].toLowerCase()+": "+best+" / "+COUNT:"No best score for this setting yet.";
  }
  function start(cfg){
    state={cfg,questions:round(cfg.level,cfg.skill),index:0,score:0,streak:0,peak:0,locked:false,answers:[],misses:[]};
    show("game");bestText(cfg);draw();
  }
  function draw(){
    const s=state,q=s.questions[s.index];
    s.locked=false;
    el("progress").textContent="Question "+(s.index+1)+" of "+COUNT;
    refreshScore();
    const h=el("equation");h.textContent=q.a+" "+signs[q.op]+" "+q.b+" = ?";
    h.setAttribute("aria-label", q.a+" "+words[q.op]+" "+q.b+" equals what?");
    el("feedback").textContent="";el("next").hidden=true;
    el("answers").replaceChildren(...q.options.map(n=>{
      const b=document.createElement("button");b.type="button";b.className="answer";b.textContent=String(n);
      b.addEventListener("click",()=>answer(n,b));return b;
    }));
    h.focus({preventScroll:true});
    readCurrent();
  }
  function refreshScore(){
    const s=state;el("score").textContent=s.score;el("streak").textContent=s.streak;
    el("steps").replaceChildren(...s.questions.map((_,i)=>{
      const x=document.createElement("span");x.className=i<s.answers.length?(s.answers[i]?"done":"miss"):i===s.index?"current":"";return x;
    }));
  }
  function answer(n,selected){
    const s=state;if(s.locked)return;s.locked=true;voice.stop();voiceStatus("");
    const q=s.questions[s.index], good=n===q.value;
    s.answers.push(good);
    if(good){s.score++;s.streak++;s.peak=Math.max(s.peak,s.streak);}
    else{s.streak=0;s.misses.push(q);selected.classList.add("wrong");}
    for(const b of el("answers").children){
      b.disabled=true;if(Number(b.textContent)===q.value)b.classList.add("correct");
    }
    el("feedback").textContent=good?"Correct!":q.a+" "+signs[q.op]+" "+q.b+" = "+q.value;
    refreshScore();
    const next=el("next");next.textContent=s.index===COUNT-1?"See results":"Next question";next.hidden=false;next.focus({preventScroll:true});
  }
  function finish(){
    voice.stop();voiceStatus("");
    const s=state;const k=key(s.cfg),isRecord=!Number.isInteger(scores[k])||s.score>scores[k];
    if(isRecord){scores[k]=s.score;try{localStorage.setItem(storeKey,JSON.stringify(scores));}catch{}}
    el("total").textContent=s.score+" / "+COUNT;
    el("resultMeta").textContent=(isRecord?"New personal best! ":"")+"Longest streak: "+s.peak+".";
    el("review").hidden=s.misses.length===0;
    el("mistakes").replaceChildren(...s.misses.map(q=>{const l=document.createElement("li");l.textContent=q.a+" "+signs[q.op]+" "+q.b+" = "+q.value;return l;}));
    bestText(s.cfg);show("result");el("finish").focus({preventScroll:true});
  }
  function back(){voice.stop();voiceStatus("");show("setup");bestText(settings());form.querySelector("button").focus({preventScroll:true});}
  form.addEventListener("submit",e=>{e.preventDefault();start(settings());});
  form.addEventListener("change",()=>bestText(settings()));
  el("hear").addEventListener("click",readCurrent);
  el("quit").addEventListener("click",back);
  el("settings").addEventListener("click",back);
  el("replay").addEventListener("click",()=>start(state.cfg));
  el("next").addEventListener("click",()=>{if(!state?.locked)return;state.index++;if(state.index===COUNT)finish();else draw();});
  bestText(settings());
})();
