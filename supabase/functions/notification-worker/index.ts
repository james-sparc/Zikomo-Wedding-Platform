import { createClient } from 'npm:@supabase/supabase-js@2'

const messages: Record<string, Record<string, string>> = {
  en: {
    new_registration: 'A new procession registration was added.',
    access_request: 'A guest requested access.',
    role_invitation: 'You have a wedding role invitation.',
    access_approved: 'Your access was approved.',
    access_rejected: 'Your access request was declined.',
    slot_reminder: 'Your procession slot is coming up.',
    you_are_next: 'You are next in the procession.',
  },
  ny: {
    new_registration: 'Pali kulembetsa kwatsopano kwa mguduli.',
    access_request: 'Mlendo wapempha chilolezo.',
    role_invitation: 'Mwaitanidwa ku udindo waukwati.',
    access_approved: 'Chilolezo chanu chavomerezedwa.',
    access_rejected: 'Pempho lanu lakanidwa.',
    slot_reminder: 'Nthawi yanu ya mguduli yayandikira.',
    you_are_next: 'Inu ndinu wotsatira mu mguduli.',
  },
  sw: {
    new_registration: 'Usajili mpya wa msafara umeongezwa.',
    access_request: 'Mgeni ameomba ufikiaji.',
    role_invitation: 'Umealikwa kwenye jukumu la harusi.',
    access_approved: 'Ufikiaji wako umeidhinishwa.',
    access_rejected: 'Ombi lako limekataliwa.',
    slot_reminder: 'Nafasi yako ya msafara inakaribia.',
    you_are_next: 'Wewe ndiye unayefuata kwenye msafara.',
  },
  fr: {
    new_registration: 'Une nouvelle inscription au cortège a été ajoutée.',
    access_request: 'Un invité demande un accès.',
    role_invitation: 'Vous avez reçu une invitation à une équipe.',
    access_approved: 'Votre accès a été approuvé.',
    access_rejected: 'Votre demande a été refusée.',
    slot_reminder: 'Votre passage approche.',
    you_are_next: 'Vous êtes le prochain dans le cortège.',
  },
}
const env = (name: string) => Deno.env.get(name) || ''
async function checked(url: string, options: RequestInit) {
  const r = await fetch(url, options)
  if (!r.ok) throw new Error('Delivery provider returned ' + r.status)
  return r
}
Deno.serve(async (req) => {
  if (
    req.method !== 'POST' ||
    !env('WORKER_SECRET') ||
    req.headers.get('x-worker-secret') !== env('WORKER_SECRET')
  )
    return new Response('Unauthorized', { status: 401 })
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  })
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await db.rpc(name, args)
    if (error) throw error
    return data
  }
  try {
    await call('schedule_reminders')
    await call('purge_guest_data')
    const jobs = (await call('claim_deliveries')) as any[]
    for (const job of jobs) {
      const channels: string[] = [...job.channels]
      const text = messages[job.language]?.[job.template] || messages.en[job.template] || 'Wedding update'
      let failure: string | null = null
      try {
        if (job.preferences?.email && job.email && !channels.includes('email')) {
          if (!env('RESEND_API_KEY') || !env('NOTIFICATION_FROM'))
            throw new Error('Email provider is not configured')
          await checked('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + env('RESEND_API_KEY'),
              'Content-Type': 'application/json',
              'Idempotency-Key': job.id + ':email',
            },
            body: JSON.stringify({
              from: env('NOTIFICATION_FROM'),
              to: [job.email],
              subject: 'Zikomo',
              text,
            }),
          })
          channels.push('email')
        }
        if (job.preferences?.push && job.tokens?.length && !channels.includes('push')) {
          const response = await checked('https://exp.host/--/api/v2/push/send', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(env('EXPO_ACCESS_TOKEN') ? { Authorization: 'Bearer ' + env('EXPO_ACCESS_TOKEN') } : {}),
            },
            body: JSON.stringify(job.tokens.map((to: string) => ({ to, title: 'Zikomo', body: text }))),
          })
          const result = await response.json()
          if (result.data?.some((x: any) => x.status === 'error'))
            throw new Error('Push provider rejected a token')
          channels.push('push')
        }
        if (job.preferences?.sms && job.phone && !channels.includes('sms')) {
          const sid = env('TWILIO_ACCOUNT_SID'),
            secret = env('TWILIO_AUTH_TOKEN'),
            from = env('TWILIO_FROM')
          if (!sid || !secret || !from) throw new Error('SMS provider is not configured')
          await checked('https://api.twilio.com/2010-04-01/Accounts/' + sid + '/Messages.json', {
            method: 'POST',
            headers: {
              Authorization: 'Basic ' + btoa(sid + ':' + secret),
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({ To: job.phone, From: from, Body: text }),
          })
          channels.push('sms')
        }
      } catch (e) {
        failure = e instanceof Error ? e.message : String(e)
      }
      await call('finish_delivery', { i: job.id, channels, failure })
    }
    const invitations = (await call('claim_invitations')) as any[]
    for (const invite of invitations) {
      let failure: string | null = null
      const text = messages[invite.language]?.role_invitation || messages.en.role_invitation
      const body = text + (env('PUBLIC_WEB_URL') ? ' ' + env('PUBLIC_WEB_URL') : '')
      try {
        if (invite.contact.includes('@')) {
          if (!env('RESEND_API_KEY') || !env('NOTIFICATION_FROM'))
            throw new Error('Email provider is not configured')
          await checked('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + env('RESEND_API_KEY'),
              'Content-Type': 'application/json',
              'Idempotency-Key': invite.id + ':invite',
            },
            body: JSON.stringify({
              from: env('NOTIFICATION_FROM'),
              to: [invite.contact],
              subject: 'Zikomo',
              text: body,
            }),
          })
        } else {
          const sid = env('TWILIO_ACCOUNT_SID'),
            secret = env('TWILIO_AUTH_TOKEN'),
            from = env('TWILIO_FROM')
          if (!sid || !secret || !from) throw new Error('SMS provider is not configured')
          await checked('https://api.twilio.com/2010-04-01/Accounts/' + sid + '/Messages.json', {
            method: 'POST',
            headers: {
              Authorization: 'Basic ' + btoa(sid + ':' + secret),
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({ To: invite.contact, From: from, Body: body }),
          })
        }
      } catch (e) {
        failure = e instanceof Error ? e.message : String(e)
      }
      await call('finish_invitation', { i: invite.id, failure })
    }
    return Response.json({ processed: jobs.length + invitations.length })
  } catch (e) {
    console.error('notification worker failed', String(e))
    return new Response('Worker failed', { status: 500 })
  }
})
