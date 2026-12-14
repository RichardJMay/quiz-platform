export function scoreLink(origin:string,edition:string,points:number){
  return origin+'/challenge#beat='+edition+':'+points.toFixed(1)
}

export function readChallenge(hash:string,edition:string){
  const parts=/^#beat=([a-z0-9-]{1,48}):((?:0|[1-9]\d?|100)\.\d)$/.exec(hash)
  if(!parts||Number(parts[2])>100)return null
  return parts[1]===edition?Number(parts[2]):'expired'
}
