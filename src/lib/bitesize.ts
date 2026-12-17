// Stable keys match Stage 1. Titles, array positions and release numbers are not IDs.
type Credit = {id:string; versions:readonly string[]}
type Level = {
  id:string
  title:string
  ruleVersion:string
  acceptedVersions:readonly string[]
  completion:'adaptive-targets'|'adaptive-targets-and-sort'|'three-independent'|'two-independent'
  replaces?:{require:'all'|'any'; sources:readonly Credit[]}
}
type Form = {version:string; total:number; pass:number; sha256:string}
export type BitesizeModule = {
  id:string
  name:string
  release:string
  access:'bitesize'
  free?:boolean
  integrated?:boolean
  physics?:boolean
  levels:readonly Level[]
  combinationRequires:readonly string[]
  assessment:{id:string; current:Form; equivalent:readonly Form[]}
}

function level(id:string,title:string,completion:Level['completion']='two-independent'):Level {
  return {id,title,completion,ruleVersion:'1',acceptedVersions:['1']}
}
function check(total:number,sha256:string) {
  return {id:'independent-check',current:{version:'1',total,pass:total,sha256},equivalent:[]}
}

export const bitesizeModules:readonly BitesizeModule[]=[
  {
    id:'motivation',free:true,integrated:true,physics:false,name:'Motivating Operations',release:'1',access:'bitesize',
    levels:[
      level('learn-distinction','Learn the distinction','adaptive-targets'),
      level('matched-examples','Matched examples','adaptive-targets-and-sort'),
      level('widen-examples','Widen the examples','adaptive-targets'),
      level('close-calls','Close calls','adaptive-targets'),
      level('sources-of-motivation','Where motivation comes from','adaptive-targets'),
    ],
    combinationRequires:['widen-examples','sources-of-motivation'],
    assessment:check(14,'ab47d51a2e387431d2e3a5895ee739096e0080f2e7701ca0b46a834e801286aa'),
  },
  {
    id:'schedules',name:'Schedules of Reinforcement',release:'1',access:'bitesize',
    levels:[
      level('count-or-clock','Count or clock?','three-independent'),
      level('reinforced-response','Which response earns it?'),
      level('read-record','Read the record'),
      level('close-calls','Close calls'),
      level('combined-schedules','Schedules in combination'),
    ],
    combinationRequires:[],
    assessment:check(15,'de528a506d09473af3c86709d4b43b7ca6d023421777349223c8715b19a93ea7'),
  },
  {
    id:'stimulus',name:'Stimulus Control',release:'1',access:'bitesize',
    levels:[
      level('signal-function','What does the signal tell you?','three-independent'),
      level('conditional-discrimination','When the correct choice changes'),
      level('matching-exclusion','Matching and exclusion'),
      level('equivalence','Which things belong together?'),
      level('generalisation','How far does learning spread?'),
      level('concept-learning','Has the concept been learned?'),
      level('transfer-of-control','From help to independence'),
    ],
    combinationRequires:[],
    assessment:check(28,'8782941510061c1646aaeade9963bd40d267883c9c76f00241355ce21e94652e'),
  },
]

export function bitesizeModule(id:string) {
  return bitesizeModules.find(m=>m.id===id)
}

export function freeLesson(topic:BitesizeModule) {
  return topic.integrated===true && topic.free===true
}

// Caller supplies grants already verified on the server. Never infer paid access
// from completion, a library click or past mastery. Not used for local previews.
export function canStudyBitesize(id:string,grants:ReadonlySet<string>) {
  const module=bitesizeModule(id)
  return !!module && grants.has(module.access)
}

type Owner = {user_id:string; module_id:string}
type Completion = Owner & {level_id:string; rule_version:string}
type Attempt = Owner & {
  assessment_id:string; assessment_version:string; assessment_sha256:string
  score:number|null; possible_score:number; pass_score:number; passed:boolean|null
  submitted_at:string|null; abandoned_at:string|null
}
type History = {
  levels:readonly Completion[]
  attempts:readonly Attempt[]
  pointer?:Owner & {last_level_id:string|null}
}

// Interpret server records only. This function neither grants entry nor writes results.
export function bitesizeRecord(module:BitesizeModule,userId:string,history:History) {
  const owns=(r:Owner)=>!!userId && r.user_id===userId && r.module_id===module.id
  const levels=history.levels.filter(owns)
  const credited=({id,versions}:Credit)=>levels.some(r=>r.level_id===id && versions.includes(r.rule_version))
  const completed=module.levels.filter(l=>{
    if(credited({id:l.id,versions:l.acceptedVersions}))return true
    const old=l.replaces
    if(!old || !old.sources.length)return false
    return old.require==='all'?old.sources.every(credited):old.sources.some(credited)
  }).map(l=>l.id)

  const {id,current,equivalent}=module.assessment
  const passes=history.attempts.filter(a=>owns(a) && a.assessment_id===id &&
    a.submitted_at && a.abandoned_at===null && a.passed===true && a.score!==null &&
    a.score>=a.pass_score && a.score<=a.possible_score)
  const mastered=passes.some(a=>[current,...equivalent].some(form=>
    a.assessment_version===form.version && a.assessment_sha256===form.sha256 &&
    a.possible_score===form.total && a.pass_score===form.pass))
  const pointer=history.pointer
  const last=pointer && owns(pointer)?pointer.last_level_id:null
  const matches=last?module.levels.filter(l=>l.id===last ||
    l.replaces?.sources.some(source=>source.id===last)):[]
  return {
    completed, total:module.levels.length, mastered,
    earlierPass:!mastered && passes.length>0,
    resume:matches.length===1 && !completed.includes(matches[0].id)?matches[0].id:null,
    applicationLevels:completed,
    combinationUnlocked:module.combinationRequires.every(key=>completed.includes(key)),
    sprintUnlocked:!module.integrated && mastered,
  }
}

// Server only. Learner accounts cannot select assessment_sha256 directly.
export const checkSummaryColumns='user_id,module_id,assessment_id,assessment_version,assessment_sha256,score,possible_score,pass_score,passed,submitted_at,abandoned_at'
