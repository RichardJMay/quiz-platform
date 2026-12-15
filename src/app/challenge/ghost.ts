import type {BotStep} from '../../lib/battle'

// Version 1: one outcome bit and four hex digits of elapsed milliseconds per tap.
// No answer text, item IDs, wall-clock dates, account data or score in the link.
export function ghostLink(origin:string,edition:string,steps:BotStep[]){
  const body=steps.map(({at,correct})=>(correct?'1':'0')+at.toString(16).padStart(4,'0')).join('')
  return origin+'/challenge#ghost=1:'+edition+':'+body
}

export function readGhost(hash:string,edition:string):BotStep[]|'expired'|'invalid'|null{
  if(!hash.startsWith('#ghost='))return null
  const match=/^#ghost=1:([a-z0-9-]{1,48}):((?:[01][0-9a-f]{4}){1,10})$/.exec(hash)
  if(!match)return 'invalid'
  if(match[1]!==edition)return 'expired'
  const steps:BotStep[]=[]
  for(let i=0;i<match[2].length;i+=5){
    const at=parseInt(match[2].slice(i+1,i+5),16)
    if(at>=60000 || (steps.length && at-steps[steps.length-1].at<180))return 'invalid'
    steps.push({at,correct:match[2][i]==='1'})
  }
  return steps
}
