import test from 'node:test'
import assert from 'node:assert/strict'
import {blockedPractice,marginalDifferencesEnabled} from '../src/lib/fluency-availability.ts'

test('Direct links to the paused activity cannot start or resume practice',()=>{
  for (const query of ['stage=concept','id=x&stage=concept','stage=con%63ept','stage=context&stage=concept','stage=Concept']){
    assert.equal(blockedPractice(new URLSearchParams(query).getAll('stage')), !marginalDifferencesEnabled)
  }
})
test('The other practice routes stay open',()=>{
  for (const stage of ['context','timing','accuracy',''])assert.equal(blockedPractice([stage]),false)
  assert.equal(blockedPractice([]),false)
})
