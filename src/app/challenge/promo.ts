export type Edition={topic:string;level?:string;name:keyof typeof featuredProfiles;difficulty:string;decoys:string[];
  items:[string,string,string,string][]}
export const editions:Record<string,Edition>={
  'mo-layla':{
    topic:'Motivating Operations',name:'Layla',level:'BCaBA',difficulty:'Intermediate',
    decoys:['Extinction','Punishment'],
    items:[
      ['Establishing effect','After a long run, water is a more effective reinforcer. Which effect on value?','After a long run, water works better as a reinforcer. Which effect on value?','After a long run, water has greater reinforcing value. Which effect on value?'],
      ['Abolishing effect','After a long drink, water is a less effective reinforcer. Which effect on value?','After a long drink, water works less well as a reinforcer. Which effect on value?','After a long drink, water has lower reinforcing value. Which effect on value?'],
      ['Evocative effect','After a long run, Jo asks for water more often. Which effect on asking?','After a long run, Jo requests water more frequently. Which effect on asking?','After a long run, Jo makes more requests for water. Which effect on asking?'],
      ['Abative effect','After a long drink, Jo asks for water less often. Which effect on asking?','After a long drink, Jo requests water less frequently. Which effect on asking?','After a long drink, Jo makes fewer requests for water. Which effect on asking?'],
      ['Motivating operation','What general term covers events that alter reinforcer value and change behaviour that has produced it?','Which general term covers events that change reinforcer value and alter behaviour that has produced it?','What general term describes events that change both reinforcer value and behaviour that has produced it?'],
      ['SD','Asking gets Jo water when a blue light is on, but never when it is off. Classify the light being on.','Jo’s requests produce water with the blue light on, but never with it off. Classify the light being on.','Jo gets water by asking when a blue light is on, but never when it is off. Classify the light being on.'],
      ['SΔ','Asking gets Jo water when a blue light is off, but never when it is on. Classify the light being on.','Jo’s requests produce water with the blue light off, but never with it on. Classify the light being on.','Jo gets water by asking when a blue light is off, but never when it is on. Classify the light being on.'],
      ['UMO','Water deprivation increases the value of water without prior learning. Which type of MO?','Water deprivation raises the value of water without prior learning. Which type of MO?','Water deprivation makes water more valuable without prior learning. Which type of MO?'],
      ['CMO-T','A locked cabinet makes a key valuable and Jo asks for the key. Which CMO?','A locked cabinet makes a key valuable and Jo requests the key. Which CMO?','A locked cabinet makes a key valuable and Jo asks someone for the key. Which CMO?'],
      ['Reinforcement','Giving water after Jo asks makes asking more likely on future runs. Which process?','Giving water after Jo asks increases asking on later runs. Which process?','Giving water after Jo asks makes asking more frequent on subsequent runs. Which process?']
    ]
  }
}

// Free challenges only. The percentages specify how often the bot gets
// 6, 7, 8, 9 or 10 answers right. The normal game score still decides who wins.
export const featuredProfiles={
  Tom:  {role:'Behavior Technician',       weights:[7,45,42,6,0], seconds:[40,62]},
  Layla:{role:'Assistant Behavior Analyst',weights:[0,6,40,46,8], seconds:[30,55]},
  Wei:  {role:'Behavior Analyst',          weights:[0,0,7,54,39], seconds:[30,43]},
  Ama:  {role:'Professor',                 weights:[0,0,0,9,91],  seconds:[19,50]}
} as const

// Generate the whole run before the first player response. No adjustment
// to the player's score, previous games, answers or pace.
export function featuredRun(name:keyof typeof featuredProfiles,random:()=>number=Math.random){
  const {weights,seconds}=featuredProfiles[name]
  let roll=random()*100,correct=6
  for(const weight of weights){
    if(roll<weight)break
    roll-=weight
    correct++
  }
  // Wei takes longer on careful, error-free runs (speed–accuracy trade-off).
  const [fast,slow]=name==='Wei' && correct===10?[42,57]:seconds
  const total=(fast+(slow-fast)*random())*1000
  const plan=Array.from({length:10},(_,i)=>{
    const hit=random()*(10-i)<correct
    if(hit)correct--
    // Vary reading times and let the bot pick up speed as choices disappear.
    const weight=(.62+.76*random())*(1.18-.04*i)
    return {correct:hit,weight}
  })
  const sum=plan.reduce((n,x)=>n+x.weight,0)
  let at=0
  return plan.map(x=>({correct:x.correct,at:(at+=total*x.weight/sum)}))
    .filter(x=>x.at<=60000)
}
