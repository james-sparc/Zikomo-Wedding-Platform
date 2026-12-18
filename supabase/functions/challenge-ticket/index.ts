import { createClient } from 'npm:@supabase/supabase-js@2'
const env = (name: string) => Deno.env.get(name) || ''
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
  'Access-Control-Allow-Methods': 'POST,OPTIONS',
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST' || !env('TURNSTILE_SECRET_KEY'))
    return new Response('Unavailable', { status: 503, headers: cors })
  try {
    const { token, purpose } = await req.json()
    if (typeof token !== 'string' || !['lookup', 'register', 'invite'].includes(purpose))
      return new Response('Invalid request', { status: 400, headers: cors })
    const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env('TURNSTILE_SECRET_KEY'), response: token }),
    })
    if (!verify.ok || !(await verify.json()).success)
      return new Response('Verification failed', { status: 403, headers: cors })
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown'
    const bytes = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(env('TURNSTILE_SECRET_KEY') + ip),
    )
    const key = Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, '0')).join('')
    const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false },
    })
    const { data, error } = await db.rpc('issue_challenge', { p: purpose, client_key: key })
    if (error) throw error
    return Response.json({ ticket: data }, { headers: cors })
  } catch {
    return new Response('Verification unavailable', { status: 429, headers: cors })
  }
})
