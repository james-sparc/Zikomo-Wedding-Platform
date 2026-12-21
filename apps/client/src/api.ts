import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import type { OutboxAction } from '@gather/domain'
import { Platform } from 'react-native'

const rememberKey = 'zikomo:remember-session'
export async function setRememberSession(remember: boolean) {
  if (Platform.OS === 'web') await AsyncStorage.setItem(rememberKey, String(remember))
}
const authStorage = {
  async getItem(key: string) {
    if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined' && await AsyncStorage.getItem(rememberKey) === 'false') return sessionStorage.getItem(key)
    return AsyncStorage.getItem(key)
  },
  async setItem(key: string, value: string) {
    if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined' && await AsyncStorage.getItem(rememberKey) === 'false') {
      sessionStorage.setItem(key, value)
      await AsyncStorage.removeItem(key)
    } else {
      if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key)
      await AsyncStorage.setItem(key, value)
    }
  },
  async removeItem(key: string) {
    if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key)
    await AsyncStorage.removeItem(key)
  },
}

export let configured = !!process.env.EXPO_PUBLIC_SUPABASE_URL && !!process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
function client(url: string, key: string) {
  return createClient(url, key, {
    auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
}
export let db = client(
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321',
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'local-configuration-required',
)
export async function loadConnection() {
  if (configured) return
  const saved = await AsyncStorage.getItem('zikomo:connection')
  if (saved) {
    const { url, key } = JSON.parse(saved)
    db = client(url, key)
    configured = true
  }
}
export async function configureConnection(url: string, key: string) {
  const parsed = new URL(url.trim())
  const local =
    parsed.hostname === 'localhost' ||
    /^(127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(
      parsed.hostname,
    )
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && local))
    throw new Error('Use HTTPS or a local development address')
  key = key.trim()
  if (!key || key.startsWith('sb_secret_')) throw new Error('Use the public anon or publishable key')
  if (key.split('.').length === 3) {
    try {
      const payload = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
      if (payload.role !== 'anon') throw new Error('Invalid key')
    } catch {
      throw new Error('Use a valid public anon key')
    }
  } else if (!key.startsWith('sb_publishable_')) throw new Error('Use a public publishable key')
  const next = client(parsed.origin, key)
  const { error } = await next.rpc('health')
  if (error) {
    await next.auth.stopAutoRefresh()
    throw new Error('Unable to reach the Gather database')
  }
  await AsyncStorage.setItem('zikomo:connection', JSON.stringify({ url: parsed.origin, key }))
  await db.auth.stopAutoRefresh()
  db = next
  configured = true
}
export async function rpc<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db.rpc(name, args)
  if (error) throw new Error(error.message)
  return data as T
}
export async function rows<T>(table: string, filter?: [string, string], select = '*'): Promise<T[]> {
  let query = db.from(table).select(select)
  if (filter) query = query.eq(filter[0], filter[1])
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as T[]
}
export const registrationColumns =
  'id,wedding_id,user_id,name,kind,people,slot,song,song_link,note,song_approved,status,position'
const outboxKey = (user: string) => 'zikomo:outbox:' + user
export async function getOutbox(user: string): Promise<OutboxAction[]> {
  return JSON.parse((await AsyncStorage.getItem(outboxKey(user))) || '[]')
}
export async function saveOutbox(user: string, actions: OutboxAction[]) {
  await AsyncStorage.setItem(outboxKey(user), JSON.stringify(actions))
}
export async function sendAction(item: OutboxAction) {
  if (item.kind === 'queue')
    return rpc('queue_action', { w: item.wedding, event_id: item.id, action: item.action, d: item.data })
  return rpc('check_in', {
    w: item.wedding,
    g: item.data.g,
    present: item.data.present,
    stamp: item.stamp,
    event_id: item.id,
  })
}
export async function manage(w: string, action: string, data: Record<string, unknown>) {
  return rpc<{ id: string | null }>('manage', { w, action, d: data })
}
export const errorMessage = (e: unknown) =>
  e instanceof Error
    ? e.message
    : typeof e === 'object' && e !== null && 'message' in e
      ? String(e.message)
      : String(e)
