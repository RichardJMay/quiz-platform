export const issues={
  unclear:'Confusing or unclear wording', multiple:'More than one possible answer',
  wrong:'Incorrect answer', typo:'Typo or grammar', other:'Other',
}
export const modes={baseline:'Baseline',teaching:'Build accuracy',accuracy:'Accuracy set',
  context:'Terms in context',choose:'Choose the term',typed:'Type the term',marginal:'Marginal differences'}
export type Item={
  quizId:string; mode:keyof typeof modes; prompt:string; choices:string[]; example?:string|null
} & ({sessionId:string;ordinal:number;questionId?:string}|{questionId:string})
export type Flagged=Item & {requestId:string}
export function itemKey(x:Item){
  return JSON.stringify([x.quizId,x.mode,'sessionId' in x?[x.sessionId,x.ordinal]:x.questionId])
}
export function toggle(items:Flagged[],item:Item,id:string){
  const key=itemKey(item)
  return items.some(x=>itemKey(x)===key)?items.filter(x=>itemKey(x)!==key):
    [...items,{...item,choices:[...item.choices],requestId:id}]
}

// Reconstruct the shrinking bank in display order without recording typed input.
export function sprintItems(quizId:string,mode:'typed'|'choose',
  questions:{id:string;question_text:string}[],terms:{id:string;term_text:string}[],
  answers:{correct:boolean;selected_term_id:string|null}[]):Item[]{
  const gone=new Set<string>()
  return questions.slice(0,answers.length).map((q,i)=>{
    const choices=mode==='typed'?[]:terms.filter(t=>!gone.has(t.id)).map(t=>t.term_text)
    const a=answers[i]
    if(a.correct&&a.selected_term_id)gone.add(a.selected_term_id)
    return {quizId,mode,questionId:q.id,prompt:q.question_text,choices}
  })
}
