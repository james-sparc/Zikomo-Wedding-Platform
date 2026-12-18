import { useRef, useState } from 'react'
import { Captcha } from './Captcha'
import { db } from './api'

export function useChallenge() {
  const [open, setOpen] = useState(false)
  const pending = useRef<{
    purpose: string
    resolve: (v: string) => void
    reject: (e: Error) => void
  } | null>(null)
  function request(purpose: 'lookup' | 'register' | 'invite'): Promise<string | undefined> {
    if (!process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY) return Promise.resolve(undefined)
    return new Promise((resolve, reject) => {
      pending.current = { purpose, resolve, reject }
      setOpen(true)
    })
  }
  async function token(value: string) {
    const current = pending.current
    if (!current) return
    pending.current = null
    setOpen(false)
    try {
      const { data, error } = await db.functions.invoke('challenge-ticket', {
        body: { token: value, purpose: current.purpose },
      })
      if (error || !data?.ticket) throw new Error('Human verification failed')
      current.resolve(data.ticket)
    } catch (e) {
      current.reject(e instanceof Error ? e : new Error(String(e)))
    }
  }
  function close() {
    pending.current?.reject(new Error('Verification cancelled'))
    pending.current = null
    setOpen(false)
  }
  return { request, challenge: open ? <Captcha onToken={(v) => void token(v)} onClose={close} /> : null }
}
