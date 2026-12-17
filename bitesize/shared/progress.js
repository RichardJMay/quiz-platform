const examGroups=STAGES.map(([id])=>course.exam[id]);
const challengeReady=()=>!!course.challenge && moduleInfo.requires.every(id=>S.cleared.has(id));
const paint=i=>course.colour?.(i)??BANDS[i%BANDS.length];
function unlockedQs(){return examGroups.flatMap((g,i)=>S.cleared.has(stageId(i))?g:[]);}
function quiz(){S.view='quiz';band(4);let todo=unlockedQs().filter(m=>!(m.id in S.answered));if(!todo.length)return hub();const m=todo[0];show(`<h2>Exam bank</h2><button class="quiet" id="leaveQuiz">Back to my progress</button><div class="panel"><span class="tag">${todo.length} QUESTIONS REMAIN</span><p class="stmt">${esc(m.q.stem)}</p><div class="opts" id="options"></div><div id="f"></div></div>`);btn('leaveQuiz',hub);window.scrollTo(0,0);shuffle(m.q.options.map((_,i)=>i)).forEach(i=>{let b=document.createElement('button');b.className='opt';b.textContent=m.q.options[i];b.onclick=()=>{S.answered[m.id]=i===m.q.answer;course.onExam?.(m,S.answered[m.id]);document.querySelectorAll('#options button').forEach(x=>x.disabled=true);b.classList.add(S.answered[m.id]?'right':'wrong');document.getElementById('f').innerHTML=`<div class="fb ${S.answered[m.id]?'good':'bad'}"><strong>${S.answered[m.id]?'Correct':'Not quite'}</strong><span>Answer: ${esc(m.q.options[m.q.answer])}</span><span>${esc(m.q.why)}</span><button class="btn" id="go">${todo.length===1?"View my progress":"Next"}</button></div>`;btn('go',quiz)};document.getElementById('options').appendChild(b)});}
function hub(){
  S.mode='hub';S.view='hub';band(0);
  const bank=unlockedQs(),total=examGroups.flat().length;
  const done=bank.filter(m=>m.id in S.answered);
  const correct=done.filter(m=>S.answered[m.id]).length;
  const remaining=bank.length-done.length;
  const last=S.attempts.at(-1),review=!!S.checkErrors?.length;
  const canCheck=S.pending||taken<checkLimit;
  const status=accountLevels?.guest?'Sign in required':S.mastered?'Passed':S.pending?'In progress':last?'Not yet passed':'Not taken';
  const next=continueIndex();
  const each=examGroups.every(g=>g.length===examGroups[0].length);
  const explanation=bank.length===total?'All exam questions are unlocked.':
    each?'Each completed level unlocks '+examGroups[0].length+' exam question'+(examGroups[0].length===1?'':'s')+'.':'Complete each teaching level to unlock its exam questions.';
  const progress=STAGES.map(([id,name],i)=>{
    const clear=S.cleared.has(id),resume=id===lastLevel&&!clear;
    const label=clear?'✓ Complete':resume?'Restart':next===i?'Start next':'Start';
    return `<button class="lessonRow ${clear?'done':''}" data-stage="${i}" aria-label="${esc(name)}. ${clear?'Completed. Replay':label}">
      <span class="step" style="--paint:${paint(i)}">${i+1}</span><span>${esc(name)}</span><span>${label}</span></button>`;
  }).join('');
  show(`<div class="ledger">
    <h2>Your progress</h2>
    <section class="panel">
      <div class="headline"><h3>Learning</h3><b>${S.cleared.size} of ${STAGES.length} complete</b></div>
      <div class="levels">${progress}</div>
      ${lastLevel && !S.cleared.has(lastLevel)?'<p class="note">Unfinished levels restart from the beginning.</p>':''}
      ${challengeReady()?`<button class="quiet" id="probes">${S.probesDone?'Replay':'Try'} the combination challenge</button>`:''}
    </section>
    <section class="panel">
      <div class="headline"><h3>Mastery</h3><b class="${S.mastered?'passed':''}">${S.mastered?'✓ ':''}${status}</b></div>
      ${last?`<div><p><b>${last.correct}/${last.total}</b> on your latest check</p>
        <div class="marks" aria-hidden="true">${Array.from({length:last.total},(_,i)=>`<i class="${i<last.correct?'ink':''}"></i>`).join('')}</div></div>`:''}
      <p>${S.mastered?(last && last.correct<moduleInfo.pass?'Your earlier pass still counts.':`You met the ${moduleInfo.pass}/${moduleInfo.total} aim.`):`Answer ${moduleInfo.pass} of ${moduleInfo.total} questions correctly without help to pass.`}
        ${S.pending?'Restart the same check from question one.':!canCheck&&!S.mastered?'No fresh checks remain. Revisit the levels for more practice.':accountLevels?.guest?'Sign in to take this check.':!S.mastered&&!last?'You can take the check at any time.':''}</p>
      ${review?'<button class="btn" id="review">Review missed questions</button>':''}
      ${canCheck&&(!S.mastered||S.pending)&&!review?`<button class="btn alt" id="check">${accountLevels?.guest?'How to sign in':S.pending?'Restart check':last?'Take another check':'Take mastery check'}</button>`:''}
      ${S.attempts.length?`<details><summary>Check history</summary>${S.attempts.map((a,i)=>`<p>Check ${i+1} · ${a.correct}/${a.total} correct</p>`).join('')}</details>`:''}
    </section>
    <section class="panel">
      <div class="headline"><h3>Exam bank</h3><b>${bank.length} of ${total} unlocked</b></div>
      <div class="bankMeter" aria-hidden="true"><i style="width:${100*bank.length/total}%"></i></div>
      <p>${explanation} ${bank.length<total?'The mastery check is separate.':''}</p>
      ${bank.length?`<p class="note">${done.length?`${correct} of ${done.length} correct this round · ${remaining} left.`:'No questions answered this round.'} Only unlocks carry over to your next session.</p>
      <button class="btn" id="quiz">${remaining?(done.length?'Continue practice':'Practise unlocked questions'):'Practise again'}</button>`:''}
    </section>
    <button class="quiet" id="home">Back to module</button>
  </div>`);
  app.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{S.mode='hub';startStage(+b.dataset.stage)});
  if(challengeReady())btn('probes',course.challenge);
  if(review)btn('review',reviewErrors);
  if(canCheck&&(!S.mastered||S.pending)&&!review)btn('check',beginCheck);
  if(bank.length)btn('quiz',()=>{if(!remaining)S.answered=Object.create(null);quiz()});
  btn('home',course.home);
  window.scrollTo(0,0);
}
