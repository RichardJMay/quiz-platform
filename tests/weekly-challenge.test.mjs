import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {editions} from '../src/app/challenge/promo.ts'
import {standings,duration} from '../src/lib/battle.ts'

for(const [id,bank] of Object.entries(editions)){
 test(id+' has a full character and three matched rounds',()=>{
   for(const mood of ['neutral','win','lose'])assert.ok(existsSync('public/bl-battles/'+bank.name+'-'+mood+'.svg'))
   const terms=bank.items.map(x=>x[0])
   assert.equal(terms.length,10)
   assert.equal(new Set([...terms,...bank.decoys]).size,12)
   const prompts=bank.items.flatMap(x=>x.slice(1))
   assert.equal(new Set(prompts).size,30)
   for(const text of prompts)assert.ok(text.trim())
   for(let i=1;i<=3;i++){
     const round={questions:bank.items.map(x=>({term:x[0],prompt:x[i]}))}
     assert.equal(standings(round,terms,[],40000).correct,10)
     assert.equal(standings(round,[],[],duration).finished,true)
   }
 })
}

import {featuredProfiles,featuredRun} from '../src/app/challenge/promo.ts'
test('Featured rivals have increasing median scores, varied timed answers and overlapping bands',()=>{
  let seed=150,previous=0
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  for(const [name,low,high] of [['Tom',25,45],['Layla',40,65],['Wei',60,80],['Ama',75,95]]){
    assert.equal(featuredProfiles[name].weights.reduce((a,b)=>a+b,0),100)
    const results=[]
    for(let i=0;i<5000;i++){
      const steps=featuredRun(name,random)
      assert.ok(steps.length<=10 && steps.length>0)
      assert.ok(steps.every((step,j)=>step.at>(steps[j-1]?.at??0)&&step.at<=duration))
      results.push(standings({questions:[]},[],steps,duration).other)
    }
    results.sort((a,b)=>a-b)
    assert.ok(results[2500]>previous)
    previous=results[2500]
    assert.ok(results.filter(x=>x>=low&&x<=high).length>=3500)
    assert.ok(results[0]<low && results.at(-1)<100)
  }
})
