const checkLimit=accountLevels?.limit??1;
let taken=accountLevels?.taken??0;
let serial=0,waiting=null;
function beginCheck(){
  window.scrollTo(0,0);
  if(accountLevels?.guest){
    show(`<h2>Independent mastery check</h2><div class="panel">
      <p>Sign in from the Bitesize page and reopen the module to take this check. Your guest progress stays separate on this browser.</p>
      <p>All lessons, practice questions and mini-games are free to play here.</p>
      <div class="row"><a class="btn" href="/bitesize" target="_blank" rel="noopener noreferrer">Open Bitesize ↗</a>
      <button class="btn alt" id="back">Back to levels</button></div></div>`);
    btn('back',course.home);
    return;
  }
  if(taken>=checkLimit&&!S.pending)return hub();
  S.view='mastery';band(4);
  show(`<h2>Independent mastery check</h2><div class="panel">
    <p>Answer one question on each of ${moduleInfo.total} distinctions. Aim for ${moduleInfo.pass} out of ${moduleInfo.total} without help. You’ll see feedback after the last answer.</p>
    <p>Each check uses fresh questions. This edition has ${checkLimit} complete ${checkLimit===1?'set':'sets'}. If you leave before submitting, you’ll restart the same set from question one.</p>
    ${S.mastered?'<p>Your earlier pass is saved. A further check won’t remove it.</p>':''}
    <div class="row"><button class="btn" id="go">${S.pending?'Restart this check':'Begin'}</button><button class="btn alt" id="back">Back to levels</button></div></div>`);
  btn('go',()=>askServer({kind:'begin'}));btn('back',course.home);
}
function askServer(request){
  if(accountLevels?.guest || waiting)return;
  waiting={serial:++serial,request};
  show(`<div class="panel" role="status">${request.kind==='begin'?'Preparing your check…':'Saving your answers…'}</div>`);
  window.parent.postMessage({type:'independent-check',serial,...request},'*');
}
window.addEventListener('message',event=>{
  if(event.source!==window.parent || !waiting || event.data?.type!=='check-result' || event.data.serial!==waiting.serial)return;
  const request=waiting.request;
  waiting=null;
  const result=event.data.result;
  if(result.kind==='form'){
    S.pending=true;S.form=result;S.picks=[];checkNext();return;
  }
  if(result.kind==='result' && result.id===request.id){finishCheck(result);return;}
  if(result.kind==='exhausted'||result.kind==='conflict'){
    const empty=result.kind==='exhausted';if(empty)taken=checkLimit;
    S.pending=false;
    show(`<h2>${empty?'No fresh check left':'Check unavailable'}</h2><div class="panel">
      <p>${empty?'You’ve used the available questions for at least one skill. Your results are saved. You can revisit any lesson for practice.':'This check could not be matched to the current edition. Your earlier results are unchanged.'}</p>
      <button class="btn" id="go">View my progress</button></div>`);
    btn('go',hub);return;
  }
  show(`<h2>Connection interrupted</h2><div class="panel"><p>We couldn’t confirm your check. Keep this tab open and try again.</p><button class="btn" id="go">Try again</button></div>`);
  btn('go',()=>askServer(request));
});
function checkNext(){
  const n=S.picks.length,it=S.form.questions[n];
  if(!it)return askServer({kind:'submit',id:S.form.id,answers:S.picks});
  show(`<h2>Independent check</h2><div class="panel"><span class="tag">${n+1}/${S.form.questions.length}</span>
    ${it.sit?`<p class="sit">${esc(it.sit)}</p>`:''}<p class="stmt">${esc(it.prompt)}</p>
    <p>${esc(it.instruction)}</p><div id="options" class="opts"></div></div>`);
  let answered=false;
  it.options.forEach(option=>{
    const b=document.createElement('button');b.className='opt';b.textContent=CAP(option.label);
    b.onclick=()=>{if(answered)return;answered=true;S.picks.push({id:it.id,choice:option.id});checkNext()};
    document.getElementById('options').appendChild(b);
  });
}
function finishCheck(result){
  S.pending=false;
  taken++;
  if(result.passed)S.mastered=true;
  S.attempts.push({correct:result.score,total:result.total});
  S.checkErrors=[];
  for(const it of result.review){
    const correct=it.chosen===it.answer;
    course.onCheck?.(it,correct);
    if(!correct)S.checkErrors.push({it:{...it,skill:it.answer},chosen:it.chosen});
  }
  S.view='result';
  const missed=result.total-result.score;
  const next=result.passed?'View my progress':missed===1?'Review the missed question':'Review '+missed+' missed questions';
  const message=result.passed
    ? 'You met the independent accuracy aim. '+(S.cleared.size===STAGES.length?'Your entire exam bank is unlocked.':'Complete teaching levels to unlock their exam questions.')
    : (S.mastered?'Your earlier pass still counts. ':'You need '+moduleInfo.pass+' out of '+result.total+' to pass. ')+
      'See why each answer fits, then try a similar example.';
  show(`<h2>${result.passed?'Mastery check passed':'Mastery check complete'}</h2>
    <div class="panel outcome">
      <div class="scoreline" role="status"><b>${result.score}/${result.total}</b><span>Correct · Result saved</span></div>
      <p>${message}</p>
      ${!result.passed && taken>=checkLimit?'<p class="note">No unused checks remain. You can still review and practise.</p>':''}
      <button class="btn" id="go">${next}</button>
      ${result.passed?'':'<button class="quiet" id="back">View my progress</button>'}
    </div>`);
  btn('go',result.passed?hub:reviewErrors);if(!result.passed)btn('back',hub);
  window.scrollTo(0,0);
}

function reviewErrors(){
  if(course.review)return course.review();
  const missed=S.checkErrors.slice();
  function next(){
    if(!missed.length){S.checkErrors=[];return hub()}
    const {it}=missed.shift();
    show(`<h2>Review</h2><div class="panel"><p>${esc(it.sit||'')}</p><p>${esc(it.prompt)}</p>
      <b>${esc(it.answer)}</b><p>${esc(it.why)}</p><button class="btn" id="next">${missed.length?'Next':'View progress'}</button></div>`);
    btn('next',next);
  }
  next();
}
