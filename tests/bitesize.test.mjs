import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
import {bitesizeModules,bitesizeModule,bitesizeRecord,canStudyBitesize} from '../src/lib/bitesize.ts'

import {lessonSource} from '../src/server/bitesize-lesson.ts'
const mo=bitesizeModule('motivation')
const assembled=await lessonSource(mo)
const owner={user_id:'learner',module_id:mo.id}
const row=(level_id,rule_version='1')=>({...owner,level_id,rule_version})
const pass={...owner,assessment_id:'independent-check',assessment_version:'1',
  assessment_sha256:mo.assessment.current.sha256,score:14,possible_score:14,pass_score:14,
  submitted_at:'2026-12-13T13:00:00Z',abandoned_at:null,passed:true}
const record=(levels=[],attempts=[],module=mo,last_level_id=null)=>
  bitesizeRecord(module,owner.user_id,{levels,attempts,pointer:{...owner,last_level_id}})

test('module and rule identifiers are unambiguous',()=>{
  assert.equal(new Set(bitesizeModules.map(m=>m.id)).size,bitesizeModules.length)
  for(const m of bitesizeModules){
    const ids=new Set(m.levels.map(l=>l.id))
    assert.equal(ids.size,m.levels.length)
    assert.match(m.id,/^[a-z][a-z0-9-]*$/)
    for(const l of m.levels)assert(l.acceptedVersions.includes(l.ruleVersion))
    for(const id of m.combinationRequires)assert(ids.has(id))
    assert.equal(m.assessment.current.pass,m.assessment.current.total)
  }
})
test('reordering, retitling and editing teaching materials preserve valid credit',()=>{
  const revised={...mo,release:'2',levels:mo.levels.map(l=>({...l,title:'Renamed '+l.title})).reverse()}
  const result=record([row('widen-examples'),row('widen-examples'),row('sources-of-motivation')],[],revised,'close-calls')
  assert.equal(result.resume,'close-calls')
  assert.equal(result.completed.length,2)
  assert(result.combinationUnlocked)
  assert(!result.sprintUnlocked)
})
test('ignore other people, other modules, retired IDs and obsolete rules',()=>{
  const result=record([{...row('close-calls'),user_id:'another'},{...row('close-calls'),module_id:'schedules'},
    row('retired'),row('close-calls','0')],[] ,mo,'retired')
  assert.deepEqual(result.completed,[])
  assert.equal(result.resume,null)
})
test('a merge can require both stages and redirect a prior resume point',()=>{
  const old=['matched-examples','widen-examples'].map(id=>({id,versions:['1']}))
  const merged={...mo.levels[1],id:'examples',replaces:{require:'all',sources:old}}
  const revised={...mo,levels:[merged],combinationRequires:['examples']}
  const partial=record([row('matched-examples')],[],revised,'widen-examples')
  assert.equal(partial.resume,'examples')
  assert(!partial.combinationUnlocked)
  assert(record(old.map(x=>row(x.id)),[],revised).combinationUnlocked)
  assert(record([row('matched-examples')],[],{...revised,levels:[{...merged,replaces:{...merged.replaces,require:'any'}}]}).combinationUnlocked)
})
test('coverage and mastery are independent and a later miss preserves a pass',()=>{
  assert(!record(mo.levels.map(l=>row(l.id))).mastered)
  const r=record([],[pass,{...pass,passed:false,score:13}])
  assert(r.mastered && !r.sprintUnlocked)
  assert.equal(r.completed.length,0)
  assert(!r.combinationUnlocked)
})
test('placement, practice, mismatched forms and abandoned checks cannot award mastery',()=>{
  for(const change of [{assessment_id:'placement'},{assessment_id:'practice'},{assessment_id:'retention'},
    {assessment_sha256:'wrong'},{pass_score:12},{submitted_at:null},{abandoned_at:'now'},{score:13},
    {user_id:'other'},{module_id:'stimulus'}])assert(!record([],[{...pass,...change}]).mastered)
})
test('old passes are historical unless explicitly accepted',()=>{
  const revised={...mo,assessment:{...mo.assessment,current:{...mo.assessment.current,version:'2'}}}
  assert(record([],[pass],revised).earlierPass)
  assert(!record([],[pass],revised).sprintUnlocked)
  revised.assessment.equivalent=[mo.assessment.current]
  assert(record([],[pass],revised).mastered)
})
test('only verified product grants count towards access, independent of achievement',()=>{
  assert(!canStudyBitesize('motivation',new Set(['fluency','battles'])))
  assert(!canStudyBitesize('missing',new Set(['bitesize'])))
  assert(canStudyBitesize('motivation',new Set(['bitesize'])))
  assert(!canStudyBitesize('motivation',new Set()))
  assert(record([],[pass]).mastered)
})

// Exercise the actual local preview scripts with a minimal DOM, without a network.
function preview(id,account=null,source=null){
  const file=(source??(id==='motivation'?assembled:readFileSync(new URL('../dev-previews/'+id+'.html',import.meta.url),'utf8')))
    .replace('/*ACCOUNT_LEVELS*/null',()=>JSON.stringify(account))
  assert.doesNotMatch(file,/battle|opponent/i)
  const element=()=>({style:{setProperty(){}},append(){},appendChild(){},innerHTML:'',textContent:'',
    addEventListener(){},querySelectorAll:()=>[],querySelector:()=>element(),
    firstElementChild:{querySelectorAll:()=>[],querySelector:()=>element()},classList:{add(){},remove(){},toggle(){}}})
  const nodes={}
  const document={getElementById:id=>nodes[id]??=element(),documentElement:element(),createElement:element,
    querySelectorAll:()=>[],querySelector:()=>element(),addEventListener(){}}
  const context=createContext({document,location:{hash:''},localStorage:{getItem:()=>null,setItem(){}},
    window:{scrollTo(){},addEventListener(){}},performance:{now:()=>1},requestAnimationFrame(){},
    setTimeout(){},setInterval(){},clearInterval(){},clearTimeout(){}})
  const run=code=>runInContext(code,context,{timeout:3000})
  for(const [,script] of file.matchAll(/<script>([\s\S]*?)<\/script>/gi))run(script)
  return run
}
const banks={schedules:'held',stimulus:'forms'}
for(const m of bitesizeModules){
  test(m.name+' matches its preview and assessment snapshot',()=>{
    const run=preview(m.id)
    assert.deepEqual(JSON.parse(run('JSON.stringify(STAGES)')),m.levels.map(l=>[l.id,l.title]))
    if(m.id!=='motivation')assert.equal(run("restoreLevels([0,0,999,'unknown']).size===1 && restoreLevels([0]).has(stageId(0))"),true)
    run('startStage(0); stageEnd()')
    assert(run('S.cleared.has(stageId(0)) && unlockedQs().length>0'))
    if(m.id==='motivation'){
      assert.equal(run('typeof RESERVED'), 'undefined')
      const bank=JSON.parse(readFileSync(new URL('../assessments/motivation-v1.json',import.meta.url),'utf8'))
      assert.equal(createHash('sha256').update(JSON.stringify(bank)).digest('hex'),m.assessment.current.sha256)
      const teaching=JSON.parse(run('JSON.stringify(BANK.flat().map(it=>[it.prompt,it.sit||""]))'))
      assert(!bank.items.some(it=>teaching.some(([p,s])=>p===it.prompt && s===it.sit)))
      return
    }
    const bank=JSON.parse(run('JSON.stringify('+banks[m.id]+')'))
    // Ignore position-generated IDs so editing unrelated teaching items is safe.
    const snapshot=bank.map(group=>group.map(q=>[q.skill,q.prompt,q.sit??null,q.graph??null,q.options,q.answer]))
    const hash=createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')
    assert.equal(hash,m.assessment.current.sha256)
  })
}
test('MO unlocks by stage identity and a later miss leaves mastery earned',()=>{
  const run=preview('motivation')
  assert(!run("S.cleared.add('widen-examples');probesReady()"))
  assert(run("S.cleared.add('sources-of-motivation');probesReady()"))
  assert(run('S.mastered=true;finishCheck({score:13,total:14,review:[],passed:false});intro();S.mastered'))
})
test('a perfect repeated Schedules form remains practice only',()=>{
  const run=preview('schedules')
  run("ask=(q,h,fn)=>fn(true,q.answer);checkRun(true)")
  assert(!run('S.mastered'))
  assert.equal(run('S.attempts.length'),0)
  run('checkRun(false)')
  assert(run('S.mastered'))
})

test('Account levels restore practice access and preserve credit after restart',()=>{
  const run=preview('motivation',{completed:['widen-examples','sources-of-motivation'],resume:'matched-examples',release:'1'})
  assert(run('probesReady() && unlockedQs().length>0 && !S.mastered && continueIndex()===1'))
  assert(run('app.innerHTML.includes("Restart level 2")'))
  run('window.events=[];window.parent={postMessage:e=>window.events.push(e)};continueStudy();stageEnd();intro()')
  assert(run('S.cleared.size===3 && continueIndex()===0 && app.innerHTML.includes("3 of 5")'))
  assert.deepEqual(JSON.parse(run('JSON.stringify(window.events)')),[
    {kind:'visit',level:'matched-examples',release:'1'},
    {kind:'complete',level:'matched-examples',release:'1'}
  ])
  run('startStage(1);stageEnd()')
  assert.equal(run('window.events.length'),3)
})
test('All levels complete leads to the board without claiming mastery',()=>{
  const run=preview('motivation',{completed:bitesizeModule('motivation').levels.map(l=>l.id),resume:null,release:'1'})
  assert(run('continueStudy(); S.view==="hub" && !S.mastered && S.cleared.size===5'))
})
test('Checkpoint accepts only current teaching IDs and ignores client ownership and scoring',async()=>{
  const {checkpoint,creditRow}=await import('../src/lib/bitesize-checkpoint.ts')
  const value={kind:'complete',level:'close-calls',release:'1',user_id:'other',rule_version:'5',passed:true}
  for(const bad of [null,{}, {...value,level:'bogus'}, {...value,release:'0'}, {...value,kind:'mastery'}])
    assert.equal(checkpoint(bad,mo),null)
  assert.deepEqual(creditRow('learner',checkpoint(value,mo),mo),{
    user_id:'learner',module_id:'motivation',level_id:'close-calls',content_release:'1',rule_version:'1'
  })
})

test('MO completion gives one primary recommendation and keeps the review accessible',()=>{
  const run=preview('motivation')
  run("finishCheck({score:13,total:14,passed:false,review:[{answer:'evocative',chosen:'abative',why:'More often',prompt:'Which effect?'}]})")
  assert(run("app.innerHTML.includes('Review the missed question') && app.innerHTML.includes('View my progress')"))
  assert(run("document.getElementById('back').onclick();app.innerHTML.includes('13/14') && app.innerHTML.includes('Check history')"))
  assert(run("document.getElementById('review').onclick();app.innerHTML.includes('Targeted review')"))
  run("finishCheck({score:14,total:14,passed:true,review:[]})")
  assert(run("app.innerHTML.includes('Mastery check passed') && !app.innerHTML.includes('sprint')"))
  assert(run("document.getElementById('go').onclick(); S.view==='hub' && app.innerHTML.includes('Exam bank')"))
})

test('MO exam access follows first level completions independently of mastery and games',()=>{
  const run=preview('motivation',{mastered:true,attempts:[{correct:14,total:14}],completed:[],taken:1})
  assert(run("window.parent={postMessage(){}};hub();app.innerHTML.includes('0 of 15 unlocked') && !app.innerHTML.includes('id=\"quiz\"')"))
  assert(run("startStage(2);stageEnd();app.innerHTML.includes('3 exam questions unlocked')"))
  assert(run("document.getElementById('bank').onclick();app.innerHTML.includes('3 of 15 unlocked')"))
  assert(run("startStage(2);stageEnd();app.innerHTML.includes('Level replay complete') && unlockedQs().length===3"))
  assert(run("startStage(1);stageEnd();startStage(0);stageEnd();hub();app.innerHTML.includes('9 of 15 unlocked')"))
  assert(run("S.answered={m1:true,m2:false,m15:true};hub();app.innerHTML.includes('1 of 2 correct this round')"))
  assert(run("document.getElementById('quiz').onclick();S.view==='quiz' && app.innerHTML.includes('7 QUESTIONS REMAIN')"))
  assert(run("document.getElementById('leaveQuiz').onclick();S.view==='hub'"))
  assert(run("startStage(3);stageEnd();startStage(4);stageEnd();hub();app.innerHTML.includes('15 of 15 unlocked') && app.innerHTML.includes('combination challenge')"))
})
test('MO placement samples teaching material without using exam items',()=>{
  const run=preview('motivation')
  assert(run('homeQuiz();S.mcq.length===5 && S.mcq.every(({it,level})=>BANK[level].includes(it) && it.options.includes(it.answer))'))
  assert(run('unlockedQs().length===0 && Object.keys(S.answered).length===0'))
})

test('A second course uses the same home, unlock, progress and mastery UI with no game',async()=>{
  const course={...mo,id:'starter',name:'Counting and timing',physics:false,
    levels:[{...mo.levels[0],id:'count',title:'Count responses'},{...mo.levels[1],id:'time',title:'Check the time'}],
    combinationRequires:[],assessment:{...mo.assessment,current:{...mo.assessment.current,total:2,pass:2}}}
  assert.equal(bitesizeModule('starter'),undefined)
  const source=await lessonSource(course)
  assert.doesNotMatch(source,/matter\.min|Motivating Operations|14 out of 14/i)
  const run=preview('starter',null,source)
  assert(run("app.innerHTML.includes('Counting and timing') && !app.innerHTML.includes('Placement questions')"))
  assert(run("startStage(1);app.innerHTML.includes('Presses occur')"))
  assert(run("stageEnd();unlockedQs().length===1 && unlockedQs()[0].id==='time-1'"))
  assert(run("hub();app.innerHTML.includes('1 of 2 unlocked') && !app.innerHTML.includes('combination challenge')"))
  assert(run("beginCheck();app.innerHTML.includes('2 out of 2')"))
  assert(run("finishCheck({passed:true,score:2,total:2,review:[]});hub();S.mastered && S.cleared.size===1"))
})

test('Tokens reward new practice, reset per level and never gate the game',()=>{
  const run=preview('motivation')
  run("window.parent={postMessage(){}};startStage(0)")
  assert.equal(run("S.ratios=[2,1,2,1,2,1,2,1,2];creditCorrect(false);creditCorrect(false);creditCorrect(false);S.tokens"),2)
  assert.equal(run("for(let i=0;i<20;i++)creditCorrect(false);S.tokens"),8)
  assert.equal(run("creditCorrect(true);S.tokens"),9)
  assert.equal(run("startStage(1);S.tokens+S.credit"),0)
  run("stageEnd();document.getElementById('play').onclick()")
  assert.equal(run("unlockedQs().length"),3)
  run("document.getElementById('closeGame').onclick();document.getElementById('skip').onclick()")
  assert.equal(run("S.stage"),2)
  assert.equal(run("S.cleared.size"),1)
})
test('Five optional games use local resources, with progress accessible even before assets load',()=>{
  const run=preview('motivation')
  run("window.parent={postMessage(){}}")
  for(let i=0;i<5;i++){
    const html=run("S.mode='linear';startStage("+i+");S.tokens=1;stageEnd();document.getElementById('play').onclick();document.getElementById('gameFrame').srcdoc")
    assert(html.includes('mo-'+(i+1)+'.js'))
    assert(!html.includes('https://'))
    const content=JSON.parse(html.match(/id="game-data">(.+?)<\/script>/s)[1])
    assert.equal(content.tokens,1)
    if(i<2) assert.equal(content.truths.length,3)
    else for(const set of content.bank)assert.equal(set.length,i===4?4:3)
    for(const [,file] of html.matchAll(/(?:href|src)="(\/bl-games\/[^"]+)"/g)){
      const code=readFileSync('public'+file,'utf8')
      assert.doesNotMatch(code,/localStorage|postMessage\(|fetch\(/)
    }
    run("document.getElementById('progressGame').onclick()")
    assert.equal(run("S.view"),'hub')
    assert.equal(run('unlockedQs().length'),3*(i+1))
  }
  assert.equal(run('S.mastered'),false)
})

test('MO games initialise, show earned shots, review and replay in an isolated document',()=>{
  const run=preview('motivation')
  run("window.parent={postMessage(){}}")
  for(let i=0;i<5;i++){
    const html=run("startStage("+i+");S.tokens=1;stageEnd();document.getElementById('play').onclick();document.getElementById('gameFrame').srcdoc")
    const noop=()=>{}, drawing=new Proxy({},{get:(obj,key)=>obj[key]||noop})
    const element=()=>({style:{},children:[],clientWidth:310,remove:noop,addEventListener:noop,
      classList:{add:noop,remove:noop,toggle:noop},getContext:()=>drawing,setAttribute:noop,querySelectorAll:()=>[]})
    const nodes={}, select=s=>nodes[s]??=element()
    const document={getElementById:id=>select('#'+id),querySelector:select,querySelectorAll:()=>[],
      createElement:element,fonts:{ready:{then:noop}},body:element(),addEventListener:noop}
    select('#game-data').textContent=html.match(/id="game-data">(.+?)<\/script>/s)[1]
    const context=createContext({document,Image:class{},matchMedia:()=>({matches:false}),navigator:{},
      addEventListener:noop,performance:{now:()=>10},requestAnimationFrame:noop,setTimeout:noop,scrollTo:noop})
    context.window=context
    for(const [,file] of html.matchAll(/<script src="(\/bl-games\/[^"]+)"/g))
      runInContext(readFileSync('public'+file,'utf8'),context,{timeout:2500})
    for(let j=0;j<5;j++){
      assert.equal(select('#balls').innerHTML.match(/class="on"/g)?.length,1)
      assert.equal(select('#balls').innerHTML.match(/class="practice"/g)?.length,2)
      select('#skip').onclick()
      assert(!select('#card').innerHTML.includes('undefined'))
      select('#restart').onclick()
    }
  }
})

test('Token requirements vary, first tries accrue credit and a perfect board is optional',()=>{
  const run=preview('motivation')
  for(const n of [11,15,16,22,32]){
    for(const r of [0,0.35,0.99]){
      const gaps=run('planTokens('+n+',()=>'+r+')')
      assert.equal(gaps.length,9)
      assert(new Set(gaps).size>1)
      assert(gaps.every(g=>g>=1&&g<=5))
      assert(Math.abs(gaps.reduce((a,b)=>a+b)-n)<=1)
    }
  }
  run("window.parent={postMessage(){}};startStage(0);S.ratios=Array(9).fill(2)")
  assert.equal(run("creditCorrect(false);registerError(LEAD[0][0],'wrong');S.credit"),1)
  assert(run("creditCorrect(false);tokenBoard(true).includes('filled arrived')"))
  assert.equal(run("creditCorrect(true);S.tokens"),1)
  assert.equal(run("stageEnd();unlockedQs().length"),3)
})

test('Shortened teaching paths preserve credit and reserve token nine until the final response',()=>{
  const run=preview('motivation')
  run("window.parent={postMessage(){}};startStage(2);S.ratios=[2,3,2,2,2,2,2,2,2];creditCorrect(false);shortenTokenPlan()")
  assert.equal(run("S.ratios.join('')"),'222222222')
  assert.equal(run("S.credit"),1)
  assert.equal(run("S.tokens"),0)
  assert.equal(run("for(let j=0;j<14;j++)shortenTokenPlan();S.ratios[0]"),2)
  assert.equal(run("for(let j=0;j<25;j++)creditCorrect(false);S.tokens"),8)
  assert.equal(run("creditCorrect(true);S.tokens"),9)
})

test('Free lessons require explicit publication and integration', async()=>{
  const {freeLesson}=await import('../src/lib/bitesize.ts')
  assert.deepEqual(bitesizeModules.filter(freeLesson).map(m=>m.id),['motivation'])
  assert(!freeLesson({...mo,integrated:false}))
  assert(!freeLesson({...mo,free:undefined}))
})
test('Guest practice resumes without accepting scores, unknown levels or injected HTML',async()=>{
  const {guestState,guestKey,updateGuest}=await import('../src/lib/bitesize-guest.ts')
  const bad=guestState(mo,'{')
  assert.equal(bad.completed.length,0)
  assert.notEqual(guestKey(mo),guestKey({...mo,release:'2'}))
  const state=guestState(mo,JSON.stringify({completed:['close-calls','close-calls','</script>'],
    resume:'unknown',mastered:true,attempts:[pass],owner:'another'}))
  assert.deepEqual(state,{guest:true,release:mo.release,completed:['close-calls'],resume:null})
  const saved=updateGuest(mo,state,{kind:'visit',level:'matched-examples',release:mo.release})
  const run=preview('motivation',guestState(mo,JSON.stringify(saved)))
  assert(run('continueIndex()===1 && unlockedQs().length>0 && !S.mastered && !S.attempts.length'))
  run('window.events=[];window.parent={postMessage:e=>window.events.push(e)};continueStudy();stageEnd()')
  const events=JSON.parse(run('JSON.stringify(window.events)'))
  const again=events.reduce((s,e)=>updateGuest(mo,s,e),saved)
  assert.deepEqual(again.completed,['matched-examples','close-calls'])
  assert.equal(again.resume,null)
  run('beginCheck();askServer({kind:"begin"})')
  assert(run('app.innerHTML.includes("Sign in") && window.events.length===2 && !waiting'))
})

test('Guest welcome keeps the title separate and offers only missing level IDs',async()=>{
  const {guestState,missingLevels}=await import('../src/lib/bitesize-guest.ts')
  const guest=guestState(mo,JSON.stringify({completed:['close-calls','learn-distinction','unknown'],mastered:true}))
  assert.deepEqual(missingLevels(guest,['learn-distinction']),['close-calls'])
  assert.deepEqual(missingLevels(guest,guest.completed),[])
  const run=preview('motivation',guest)
  assert.match(run('app.innerHTML'),/<h1>Motivating Operations<\/h1><p class="big">/)
  assert.match(run('app.innerHTML'),/Guest progress stays/)
  assert.doesNotMatch(run('app.innerHTML'),/Your account saves/)
})
