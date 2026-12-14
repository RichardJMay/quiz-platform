import {createClient} from '@supabase/supabase-js'

export function weeklyDB(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL
  const key=process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url || !key)throw new Error('Missing weekly challenge configuration')
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
}

export async function currentBattle(){
  const now=new Date().toISOString()
  const {data,error}=await weeklyDB().from('bl_weekly_totals').select('edition,bank')
    .lte('starts_at',now).gt('ends_at',now).maybeSingle()
  if(error)throw new Error('Challenge unavailable')
  return data
}
