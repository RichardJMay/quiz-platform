import {currentBattle} from '../server'

export const dynamic='force-dynamic'
export async function GET(){
  const headers={'Cache-Control':'private, no-store'}
  try{
    const row=await currentBattle()
    if(row)return Response.json({edition:row.edition},{headers})
  }catch{}
  return new Response(null,{status:503,headers})
}
