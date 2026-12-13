export type BattleQuestion={term:string; prompt:string; kind:string}
export type Round={options:string[];questions:BattleQuestion[];why:Record<string,string>}
type Tier={use:string[];decoys:string[];q:Record<string,[string,string]>}
export type Bank={tiers:Tier[];why:Record<string,string>}
export const duration=60000
export function shuffleBattle<T>(input:T[]){
  const items=input.slice()
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    const tmp=items[i]
    items[i]=items[j]
    items[j]=tmp
  }
  return items
}
export function drawRound(bank:Bank,index:number):Round{
  const tier=bank.tiers[index]
  if(!tier || tier.use.length!==10)throw Error('Unknown battle')
  const options=shuffleBattle([...tier.use,...shuffleBattle(tier.decoys).slice(0,2)])
  if(new Set(options).size!==12)throw Error('Invalid battle board')
  const kinds=shuffleBattle([0,0,0,0,0,1,1,1,1,1])
  const questions=shuffleBattle(tier.use).map((term,i)=>({
    term,kind:kinds[i]?'Example':'Definition',prompt:tier.q[term][kinds[i]]
  }))
  return {options,questions,why:Object.fromEntries(options.map(key=>[key,bank.why[key]]))}
}

// Preserve the original accuracy weighting and capped speed bonus.
export function score(correct:number,ms:number){
  const bonus=Math.max(0,Math.min(1,(duration-ms)/55000))
  return Math.round(1000*(correct/10)**3*(.75+.25*bonus))/10
}
export type BotStep={at:number;correct:boolean}
export function simulate(rival:{pace:number;accuracy:number}){
  const pace=.82+Math.random()*.38
  const accuracy=Math.max(.65,Math.min(.97,rival.accuracy+(Math.random()-.5)*.1))
  const steps:BotStep[]=[]
  let phase=1,left=3,recover=false,at=0
  for(let i=0;i<10;i++){
    const z=Math.sqrt(-2*Math.log(Math.max(1e-8,Math.random())))*Math.cos(2*Math.PI*Math.random())
    at+=Math.max(650,rival.pace*1000*pace*phase*Math.exp(.55*z-.55**2/2)+
      (Math.random()<.12?1200+Math.random()*2400:0)+(recover?500+Math.random()*1500:0))
    if(at>duration)break
    if(--left<=0){phase=shuffleBattle([.7,1,1.45])[0];left=2+Math.floor(Math.random()*5)}
    const chance=Math.max(.55,Math.min(.97,accuracy-(phase>1.2 ? .07 : 0)-(recover ? .04 : 0)))
    const correct:boolean=Math.random()<chance
    recover=!correct
    steps.push({at,correct})
  }
  return steps
}
export function standings(round:Round,answers:string[],steps:BotStep[],elapsed:number,quit=false){
  const finished=!quit && (answers.length===10 || elapsed>=duration)
  const visible=steps.filter(step=>finished || step.at<=elapsed)
  const rivalMs=visible.length===10?visible[9].at:finished?duration:elapsed
  const correct=answers.filter((a,i)=>a===round.questions[i].term).length
  const theirs=visible.filter(step=>step.correct).length
  const mine=score(correct,elapsed),other=score(theirs,rivalMs)
  return {finished,correct,theirs,mine,other,opponentAnswers:visible.length,rivalMs,won:finished && mine>other}
}
