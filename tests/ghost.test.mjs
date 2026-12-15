import test from 'node:test'
import assert from 'node:assert/strict'
import {readGhost,ghostLink} from '../src/app/challenge/ghost.ts'
import {standings,duration} from '../src/lib/battle.ts'

const edition='mo-01'
const round={questions:Array.from({length:10},()=>({term:'right'}))}
function replay(steps){
  const url=new URL(ghostLink('https://example.org',edition,steps))
  assert.equal(url.pathname+url.search,'/challenge')
  assert.equal(readGhost(url.hash,'other'),'expired')
  const decoded=readGhost(url.hash,edition)
  assert.deepEqual(decoded,steps)
  return decoded
}
test('All 1024 answer patterns reproduce the original score, including an early-finishing challenger',()=>{
  for(let mask=0;mask<1024;mask++){
    const steps=round.questions.map((_,i)=>({at:101+i*3167,correct:Boolean(mask&(1<<i))}))
    const answers=steps.map(x=>x.correct?'right':'wrong')
    const original=standings(round,answers,[],steps[9].at)
    const ghost=replay(steps)
    for(const elapsed of [20000,duration]){
      assert.equal(standings(round,answers,ghost,elapsed).other,original.mine)
    }
  }
})
test('Partial runs time out, and events appear only when due',()=>{
  for(let n=1;n<10;n++){
    const steps=Array.from({length:n},(_,i)=>({at:59999-(n-1-i)*1000,correct:true}))
    const ghost=replay(steps)
    assert.equal(standings(round,[],ghost,59998).opponentAnswers,n-1)
    assert.equal(standings(round,[],ghost,59999).opponentAnswers,n)
    assert.equal(standings(round,[],ghost,duration).other,standings(round,Array(n).fill('right'),[],duration).mine)
  }
})
test('Reject invalid, unordered, excessive and out-of-range events and ignore ordinary score links',()=>{
  for(const payload of ['','20001','1ffff','1ea60','1000110000','1000010001','10000'.repeat(11),'1abcd&name=x']){
    assert.equal(readGhost('#ghost=1:mo-01:'+payload,edition),'invalid')
  }
  assert.equal(readGhost('#beat=mo-01:45.0',edition),null)
})
