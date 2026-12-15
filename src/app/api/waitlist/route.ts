import { betaMode } from '../../../lib/beta'
import { waitlistRequest } from '../../../server/waitlist'

export async function POST(request: Request) {
  if (!betaMode) return new Response(null,{status:404})
  return waitlistRequest(request, async email => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('Missing waitlist configuration')
    const {createClient} = await import('@supabase/supabase-js')
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
    const {error} = await db.from('bl_beta_waitlist').insert({email}).abortSignal(AbortSignal.timeout(10000))
    if (error && error.code !== '23505') throw new Error('Waitlist unavailable')
  })
}
