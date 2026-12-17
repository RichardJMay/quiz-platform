const moduleInfo=/*MODULE_INFO*/null;
const STAGES=moduleInfo.levels;
const NAMES=STAGES.map(pair=>pair[1]);
const stageId=i=>STAGES[i][0];
const CAP = s => s ? s[0].toUpperCase()+s.slice(1) : "";
const BANDS=["var(--s1)","var(--s2)","var(--s3)","var(--s4)","var(--s5)","var(--s6)"];
let S;
const $=h=>{const d=document.createElement("div");d.innerHTML=h.trim();return d.firstElementChild};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const app=document.getElementById("app");
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function band(i){document.documentElement.style.setProperty("--band",BANDS[i%BANDS.length])}
const accountLevels = /*ACCOUNT_LEVELS*/null;
let lastLevel = accountLevels?.resume;
function recordLevel(kind,i){
  lastLevel=stageId(i);
  if(accountLevels && window.parent!==window){
    window.parent.postMessage({kind,level:lastLevel,release:accountLevels.release},'*');
  }
}
function continueIndex(){
  const pending=STAGES.findIndex(([id])=>id===lastLevel&&!S.cleared.has(id));
  return pending>=0?pending:STAGES.findIndex(([id])=>!S.cleared.has(id));
}
function continueButton(){
  const i=continueIndex();
  if(i<0)return '<button class="btn" id="continueLevel">View my progress</button>';
  return '<button class="btn" id="continueLevel">'+(stageId(i)===lastLevel?'Restart':'Start')+' level '+(i+1)+'</button>';
}
function continueStudy(){
  const i=continueIndex();
  if(i<0)return hub();
  S.mode='linear';startStage(i);
}
function reset(){S={stage:0,mode:'linear',view:'intro',cleared:new Set(accountLevels?.completed||[]),logs:[],attempts:accountLevels?.attempts?.slice()||[],pending:!!accountLevels?.pending,busted:new Set(),answered:Object.create(null),mastered:!!accountLevels?.mastered,focus:[],tokens:0};}
function hud(){document.getElementById('hud').innerHTML=`<span>${S.view==='stage'?'LEVEL '+(S.stage+1)+' / '+NAMES.length:S.view==='mastery'?'MASTERY CHECK':esc(moduleInfo.name.toUpperCase())}</span><span>${S.cleared.size}/${NAMES.length} LEVELS CLEAR</span>`;}
function savingNote(){
  return accountLevels?.guest
    ? 'Guest progress stays in this browser. Unfinished levels restart from the beginning. Sign in to save across devices and take the independent mastery check.'
    : 'Your account saves completed levels. An unfinished level starts again from the beginning. Mastery results are saved separately. Practice answers and game scores stay in this session.';
}
function show(html){app.innerHTML=`<div class="col">${html}</div>`;hud();return app.firstElementChild;}
function btn(id,fn){document.getElementById(id).onclick=fn;}

function startStage(i){
  if(!STAGES[i])return;
  window.scrollTo(0,0);
  S.stage=i; S.tokens=0; S.ratios=[]; S.credit=0;
  recordLevel('visit',i);
  course.teach(i);
}
function stageEnd(){
  const i=S.stage,group=examGroups[i],fresh=!S.cleared.has(stageId(i));
  if(fresh)recordLevel('complete',i);
  S.cleared.add(stageId(i));
  S.view='gameReady';
  const unlock=group.length+' exam question'+(group.length===1?'':'s')+' unlocked';
  const notice=`<span class="tag">LEVEL ${i+1} CLEAR</span><div class="panel">
    <h2>${fresh?unlock:'Level replay complete'}</h2>
    <p>You now have access to <b>${unlockedQs().length} of ${examGroups.flat().length}</b> exam questions.${course.afterLevel?' Your game score doesn’t affect access.':''}</p>
    <button class="quiet" id="bank">View my progress &amp; exam bank</button></div>`;
  window.scrollTo(0,0);
  if(course.afterLevel)course.afterLevel(i,notice);
  else show(notice);
  btn('bank',hub);
}

function home(){
  S.mode='home';S.view='intro';band(0);window.scrollTo(0,0);
  const levels=NAMES.map((name,i)=>{
    const description=course.describe?.(i),game=course.game?.(i);
    return `<button class="cart pickable" data-start="${i}" style="--c:${paint(i)}"><div class="sw"></div>
      <div><b class="nm">${i+1}. ${esc(name)}</b>
      ${S.cleared.has(stageId(i))?'<strong>✓ Complete</strong>':stageId(i)===lastLevel?'<strong>Last opened</strong>':''}
      ${description?`<span>${esc(description)}</span>`:''}
      ${game?`<em>Optional: ${esc(game)}</em>`:''}</div></button>`;
  }).join('');
  show(`<h1>${esc(moduleInfo.name)}</h1>
    <p class="big">${esc(course.introduction)}</p>
    <button class="quiet" id="history">View my progress &amp; exam bank</button>
    <p><b>${S.cleared.size} of ${STAGES.length} levels complete.</b> Choose any level.</p>
    ${continueIndex()>=0?continueButton():''}<div class="carts">${levels}</div>
    <div class="panel"><p><b>Learn at your own pace.</b> All teaching is open from the start. Completing a level unlocks its exam questions.</p>
    <p class="session-note">${savingNote()}</p></div>
    <div class="panel"><h2>${course.placement?'Not sure where to start?':'Mastery check'}</h2>
    <p>${course.placement?'Try placement questions for a suggested starting level. ':''}The independent check tests ${moduleInfo.total} distinctions and records your result.</p>
    <div class="row"><button class="btn alt" id="hCheck">${accountLevels?.guest?'Mastery check · Sign in':S.pending?'Restart mastery check':taken>=checkLimit?'View results':'Mastery check'}</button>
    ${course.placement?'<button class="btn alt" id="hMcq">Placement questions</button>':''}</div>
    ${course.recommendation?.()??''}</div>
    ${course.references?`<div class="panel"><h2>Key references</h2><p>${esc(course.reading||'')}</p>
      <div class="row"><button class="btn alt" id="hRefs">Read the key references</button>
      <button class="btn alt" id="hAbout">About this module</button></div></div>`:''}`);
  btn('history',hub);
  if(course.references){btn('hRefs',course.references);btn('hAbout',course.welcome)}
  const go=i=>{S.mode='linear';startStage(i)};
  if(continueIndex()>=0)btn('continueLevel',continueStudy);
  app.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>go(+b.dataset.start));
  btn('hCheck',()=>{S.mode='home';taken>=checkLimit&&!S.pending?hub():beginCheck()});
  if(course.placement)btn('hMcq',course.placement);
  if(course.recommendedIndex && document.getElementById('hRec'))btn('hRec',()=>go(course.recommendedIndex()));
}

// Session rewards belong to the current level. They never enter a progress record.
// Draw a bounded sequence of response requirements for this level.
// Randomise both the total and the gaps. An error never consumes credit.
function planTokens(typical,random=Math.random){
  const total=Math.max(10,typical+Math.floor(random()*3)-1);
  const gaps=Array(9).fill(Math.floor(total/9));
  for(let k=0;k<total%9;k++)gaps[k]++;
  if(gaps[8]>=2){gaps[8]--;gaps[0]++}
  for(let k=8;k>0;k--){
    const j=Math.floor(random()*(k+1));
    [gaps[k],gaps[j]]=[gaps[j],gaps[k]];
  }
  return gaps;
}
// When a secure target skips a planned question, remove one remaining
// response requirement. Never award a token just for skipping practice.
function shortenTokenPlan(){
  let best=-1, largest=1;
  for(let i=S.tokens;i<S.ratios.length;i++){
    const left=S.ratios[i]-(i===S.tokens?S.credit:0);
    if(left>largest){best=i;largest=left}
  }
  if(best>=0)S.ratios[best]--;
}
function creditCorrect(finalTask){
  if(S.tokens>=9||!S.ratios?.length)return false;
  S.credit++;
  if(S.credit<S.ratios[S.tokens]||(S.tokens===8&&!finalTask))return false;
  S.tokens++;S.credit=0;
  return true;
}
function tokenBoard(animate=false){
  const slots=Array.from({length:9},(_,i)=>i<S.tokens?
    `<i class="filled${animate&&i===S.tokens-1?' arrived':''}">r<sup>+</sup></i>`:'<i></i>').join('');
  return `<div class="bl-board"><b>Tokens <span>${S.tokens}/9</span></b><div aria-hidden="true">${slots}</div></div>`;
}
function refreshBoard(){
  document.getElementById('tokenCount').innerHTML=tokenBoard(true);
}
function gameDocument(game,tokens){
  const root='/bl-games/v1/';
  const data=JSON.stringify({...game.content,tokens}).replace(/</g,'\\u003c');
  const scripts=[...(game.resources||[]),game.id].map(name=>
    '<script src="'+root+name+'.js"><\/script>').join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>'+esc(game.name)+'</title><link rel="stylesheet" href="'+root+'style.css"></head><body>'+
    game.html+'<script type="application/json" id="game-data">'+data+'<\/script>'+scripts+'</body></html>';
}
function offerGame(notice,game,label,advance){
  const leave=()=>{window.scrollTo(0,0);advance()};
  const render=()=>{
    S.view='gameReady';
    window.scrollTo(0,0);
    show(notice+(game?`<section class="panel reward">
      <span class="tag">Optional game</span><h2>${esc(game.name)}</h2>
      ${tokenBoard()}
      <p>${esc(game.reward)}</p><p>${esc(game.how)}</p>
      <button class="btn" id="play">Play game</button>
      <p class="session-note">Replay freely. Tokens and stars are just for this session.</p>
      </section>`:'')+`<button class="btn alt" id="skip">${esc(label)}</button>`);
    btn('bank',hub);btn('skip',leave);
    if(game)btn('play',()=>{
      S.view='game';
      window.scrollTo(0,0);
      show(`<section id="bl-game-player"><nav aria-label="Game controls">
        <button id="closeGame">Exit game</button>
        ${S.mode==='hub'?'':'<button id="progressGame">Progress</button>'}
        <button id="nextGame">${esc(label)}</button></nav>
        <iframe sandbox="allow-scripts" id="gameFrame" title="${esc(game.name)}"></iframe></section>`);
      btn('closeGame',()=>{render();document.getElementById('play').focus?.()});btn('nextGame',leave);
      if(S.mode!=='hub')btn('progressGame',hub);
      document.getElementById('gameFrame').srcdoc=gameDocument(game,S.tokens);
      document.getElementById('closeGame').focus?.();
    });
  };
  render();
}
