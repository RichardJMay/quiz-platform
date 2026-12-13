import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {drawRound,score,simulate,standings} from '../src/lib/battle.ts'
import {rivals,upcoming} from '../src/app/battles/roster.ts'
import {GET} from '../src/app/bitesize/preview/[topic]/route.ts'

const bank=JSON.parse(readFileSync('assessments/battle-motivation.json','utf8'))
test('Only MO is playable and both retired module previews stay closed',async()=>{
  assert.equal(upcoming.length,32)
  for(const entry of upcoming)assert(existsSync('public/bl-battles/team-'+entry.id+'.svg'))
  for(const topic of ['stimulus','schedules']){
    const response=await GET(null,{params:Promise.resolve({topic})})
    assert.equal(response.status,404)
    assert.equal(await response.text(),'Coming soon')
  }
  assert.throws(()=>drawRound(bank,4))
})
test('All four matchups have ten distinct answers, two decoys and balanced examples',()=>{
  assert.equal(rivals.length,4)
  for(const [i,rival] of rivals.entries()){
    for(const mood of ['neutral','win','lose'])assert(existsSync('public/bl-battles/'+rival.name+'-'+mood+'.svg'))
    for(let j=0;j<100;j++){
      const {questions,options,why}=drawRound(bank,i)
      assert.equal(new Set(options).size,12)
      assert.equal(new Set(questions.map(q=>q.term)).size,10)
      assert.equal(questions.filter(q=>q.kind==='Definition').length,5)
      for(const q of questions)assert(q.prompt && options.includes(q.term) && why[q.term])
      const bot=simulate(rival)
      assert(bot.length<=10 && bot.every((step,k)=>step.at<=60000 && step.at>(bot[k-1]?.at??0)))
    }
  }
})
test('Completion, ties, deadline and quitting have distinct outcomes',()=>{
  const round=drawRound(bank,0)
  const answers=round.questions.map(q=>q.term)
  const bot=answers.map((_,i)=>({correct:true,at:5000*(i+1)}))
  assert.equal(score(10,5000),100)
  assert.equal(score(10,60000),75)
  assert(score(9,5000)<score(10,60000))
  assert(standings(round,answers,bot,30000).won)
  assert(!standings(round,answers,bot,50000).won)
  assert(!standings(round,answers.slice(0,8),[],29000,true).won)
  assert(standings(round,answers.slice(0,8),[],60000).finished)
  assert.equal(standings(round,[],bot,10000).opponentAnswers,2)
})
