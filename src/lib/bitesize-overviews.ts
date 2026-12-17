// Add one entry per finished module. The route also checks the module's release flags.
type Overview = {
  id:string
  title:string
  description:string
  alt:string
  question:string
  introduction:string
  perspective?:string
  example:{
    title:string
    setup:string
    effects:readonly {heading:string; text:string; term:string; detail?:string}[]
    question:string
    explanation:string
  }
  practice:string
  related:readonly string[]
  readings:readonly {authors:string; year:number; title:string; journal:string; volume:number; issue:number; pages:string; doi:string}[]
}

const overviews:readonly Overview[]=[
  {
    id:'motivation',
    title:'Motivating Operations in ABA | Free Bitesize Lesson',
    description:'Explore motivating operations in applied behavior analysis. Compare value-altering and behavior-altering effects in five free levels with practice questions and games.',
    alt:'A rat resting beside a lever in an operant chamber',
    question:'Why might a rat enthusiastically press a lever for food before a meal but hardly touch it afterward?',
    introduction:'In applied behavior analysis (ABA), a motivating operation is an environmental event that changes how effective a consequence is in the moment. It also changes how likely we are to see behavior that has produced that consequence in the past.',
    perspective:'Focusing on environmental changes keeps our attention on events we can observe and manipulate, without having to infer internal drives or hypothetical states.',
    example:{
      title:'The post-meal slump',
      setup:'Pressing a lever delivers a food pellet every time. Once it has eaten its fill, the rat returns to the chamber. Pressing the lever still produces food exactly as before. Motivating operations are characterized by two immediate effects. We call these the value-altering and behavior-altering effects.',
      effects:[
        {heading:'The value of food',text:'Food may now be less effective as a reinforcer. This decrease in effectiveness is the meal’s',term:'abolishing effect',
          detail:'How might we know that a reinforcer is less effective? Well, think about what reinforcers do – they strengthen repertoires! If we tried to teach the rat a new response using food pellets, we might find that the response develops more slowly after a meal than before one.'},
        {heading:'The rate of pressing',text:'The rat may now press the lever less often. This decrease in behavior is the meal’s',term:'abative effect'}
      ],
      question:'So, if you saw the rat pressing less often, could you conclude it had eaten its fill?',
      explanation:'No. Pressing could also decline if the lever stopped delivering food. You need to know what changed. In this example, the rat ate a meal and pressing still produces food.'
    },
    practice:'Start by identifying what has changed and in which direction. Then compare nearly identical situations, distinguish motivation from stimulus control, and explore how learning history can change what works as a reinforcer from moment to moment.',
    related:['stimulus','schedules'],
    readings:[
      {authors:'Laraway, S., Snycerski, S., Michael, J., & Poling, A.',year:2003,
        title:'Motivating operations and terms to describe them: Some further refinements.',
        journal:'Journal of Applied Behavior Analysis',volume:36,issue:3,pages:'407–414',doi:'10.1901/jaba.2003.36-407'},
      {authors:'Michael, J.',year:1982,
        title:'Distinguishing between discriminative and motivational functions of stimuli.',
        journal:'Journal of the Experimental Analysis of Behavior',volume:37,issue:1,pages:'149–155',doi:'10.1901/jeab.1982.37-149'}
    ]
  }
]

export function moduleOverview(id:string){
  return overviews.find(item=>item.id===id)
}
