import { createClient } from 'npm:@supabase/supabase-js@2'
const env = (name: string) => Deno.env.get(name) || ''
function imageType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return 'image/png'
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp'
  return null
}
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
  'Access-Control-Allow-Methods': 'POST,OPTIONS',
}
async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 })
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const token = req.headers.get('Authorization')
  if (!token) return new Response('Unauthorized', { status: 401 })
  const client = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: token } },
    auth: { persistSession: false },
  })
  const {
    data: { user },
    error,
  } = await client.auth.getUser()
  if (error || !user) return new Response('Unauthorized', { status: 401 })
  if (Number(req.headers.get('content-length') || 0) > 5242880)
    return new Response('Image too large', { status: 413 })
  const reader = req.body?.getReader()
  if (!reader) return new Response('Image required', { status: 400 })
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > 5242880) {
      await reader.cancel()
      return new Response('Image too large', { status: 413 })
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  const type = imageType(bytes)
  if (!type || req.headers.get('content-type')?.split(';')[0] !== type)
    return new Response('Unsupported image', { status: 415 })
  if (!env('IMAGE_SCANNER_URL')) return new Response('Image scanner is not configured', { status: 503 })
  try {
    const scan = await fetch(env('IMAGE_SCANNER_URL'), {
      method: 'POST',
      headers: { 'Content-Type': type, Authorization: 'Bearer ' + env('IMAGE_SCANNER_TOKEN') },
      body: bytes,
    })
    if (!scan.ok || (await scan.json()).clean !== true)
      return new Response('Image scan failed', { status: 422 })
    const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false },
    })
    const ext = type === 'image/jpeg' ? 'jpg' : type === 'image/png' ? 'png' : 'webp'
    const path = user.id + '/' + crypto.randomUUID() + '.' + ext
    const upload = await admin.storage
      .from('wedding-covers')
      .upload(path, bytes, { contentType: type, upsert: false })
    if (upload.error) throw upload.error
    return Response.json({ path })
  } catch (e) {
    console.error('Cover upload failed', String(e))
    return new Response('Upload failed', { status: 500 })
  }
}
Deno.serve(async (req) => {
  const response = await handle(req)
  for (const [key, value] of Object.entries(cors)) response.headers.set(key, value)
  return response
})
