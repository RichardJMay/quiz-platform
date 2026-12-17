// Navigation hints only. They never confer level credit or access.
export function openedKey(id:string,owner?:string){
  return 'bl:opened:'+(owner ?? 'guest')+':'+id
}

export function markLessonOpened(id:string,owner?:string){
  try {localStorage.setItem(openedKey(id,owner),'1')}
  catch { /* Saved progress can still identify a returning learner. */ }
}

export function moduleDestination(lesson:string,guide:string|undefined,opened:boolean,completed:number,started:boolean){
  return guide && !opened && completed===0 && !started ? guide : lesson
}
