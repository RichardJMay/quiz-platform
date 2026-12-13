// Worked example for authors. This file has no live route or catalogue entry.
const learning={
  'count':{
    summary:'Identify how many responses are required.',
    model:'A light comes on after every third press. Count presses, even when the presses are far apart.',
    prompt:'Which response first turns on the light?',
    options:['The first press','The third press'],correct:1,
    feedback:'The third press completes the count of three.'
  },
  'time':{
    summary:'Identify the first response after an interval.',
    model:'The first press after four seconds turns on a light. The passage of time alone cannot turn it on.',
    prompt:'Presses occur at 1, 3 and 6 seconds. When does the light come on?',
    options:['At 4 seconds','At 6 seconds'],correct:1,
    feedback:'The six-second press is the first response after the interval.'
  }
}
function teach(i){
  const level=learning[stageId(i)]
  S.view='stage'
  band(i)
  show(`<h2>${esc(NAMES[i])}</h2><div class="panel"><p>${esc(level.model)}</p>
    <p class="stmt">${esc(level.prompt)}</p><div id="choices" class="opts"></div>
    <p id="feedback" role="status"></p><button class="quiet" id="leave">Back to levels</button></div>`)
  btn('leave',home)
  for(const answer of shuffle(level.options)){
    const button=document.createElement('button')
    button.className='opt'
    button.textContent=answer
    button.onclick=()=>{
      if(answer===level.options[level.correct])return stageEnd()
      document.getElementById('feedback').textContent=level.feedback+' Try again.'
    }
    document.getElementById('choices').appendChild(button)
  }
}
const course={
  introduction:'Work out which response turns on a light.',
  welcome:home,home,teach,
  describe:i=>learning[stageId(i)].summary,
  exam:{
    count:[{id:'count-1',q:{stem:'A token follows every fifth correct answer. Which schedule is this?',
      options:['FR 5','FI 5 minutes'],answer:0,why:'The requirement is a fixed count of five correct answers.'}}],
    time:[{id:'time-1',q:{stem:'The first response after ten minutes earns a token. Which schedule is this?',
      options:['FR 10','FI 10 minutes'],answer:1,why:'The interval is fixed and a response is required.'}}]
  }
}
