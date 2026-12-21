import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'
import { Platform } from 'react-native'
import { randomUUID } from 'expo-crypto'
import {
  can,
  optimisticQueue,
  type Guest,
  type OutboxAction,
  type Programme,
  type Registration,
  type Role,
  type Wedding,
} from '@gather/domain'
import { db, errorMessage, getOutbox, registrationColumns, rows, rpc, saveOutbox, sendAction } from './api'

export type SessionUser = { id: string; email?: string; phone?: string }
export type Bundle = {
  wedding: Wedding
  programme: Programme[]
  member: boolean
  roles: Role[]
  myTasks: any[]
  registrations: Registration[]
  guests: Guest[]
  attendance: any[]
  tasks: any[]
  budget: any[]
  payments: any[]
  pledges: any[]
  memberships: any[]
  invitations: any[]
  requests: any[]
}
async function cached<T>(key: string, online: boolean, fetcher: () => Promise<T>): Promise<T> {
  const storageKey = 'zikomo:cache:' + key
  if (!online) {
    const data = await AsyncStorage.getItem(storageKey)
    if (data) return JSON.parse(data)
    throw new Error('No saved data for this wedding on this device')
  }
  const data = await fetcher()
  await AsyncStorage.setItem(storageKey, JSON.stringify(data))
  return data
}
export function useWorkspace(user: SessionUser | null, wid: string | null, code: string) {
  const query = useQueryClient()
  const [online, setOnline] = useState<boolean | null>(null)
  const [outbox, setOutbox] = useState<OutboxAction[]>([])
  const [failure, setFailure] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const outRef = useRef<OutboxAction[]>([])
  const busy = useRef(false)
  const writes = useRef<Promise<void>>(Promise.resolve())
  const userId = user?.id
  function persist(id: string, items: OutboxAction[]) {
    const write = writes.current.catch(() => {}).then(() => saveOutbox(id, items))
    writes.current = write
    return write
  }
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const update = () => setOnline(window.navigator.onLine)
      update()
      window.addEventListener('online', update)
      window.addEventListener('offline', update)
      return () => {
        window.removeEventListener('online', update)
        window.removeEventListener('offline', update)
      }
    }
    return NetInfo.addEventListener((state) =>
      setOnline(state.isConnected !== false && state.isInternetReachable !== false),
    )
  }, [])
  useEffect(() => {
    let live = true
    outRef.current = []
    setOutbox([])
    setFailure('')
    if (userId)
      getOutbox(userId)
        .then((v) => {
          if (live) {
            outRef.current = v
            setOutbox(v)
          }
        })
        .catch((e) => setFailure(errorMessage(e)))
    return () => {
      live = false
    }
  }, [userId])
  const flush = useCallback(async () => {
    if (!userId || !online || busy.current) return
    busy.current = true
    setSyncing(true)
    try {
      while (outRef.current.length) {
        const item = outRef.current[0]
        await sendAction(item)
        const next = outRef.current.filter((x) => x.id !== item.id)
        outRef.current = next
        await persist(userId, next)
        setOutbox(next)
      }
      setFailure('')
      await query.invalidateQueries({ queryKey: ['bundle', userId] })
    } catch (e) {
      setFailure(errorMessage(e))
    } finally {
      busy.current = false
      setSyncing(false)
    }
  }, [userId, online, query])
  useEffect(() => {
    if (online && outbox.length && !failure) void flush()
  }, [online, outbox.length, failure, flush])
  async function enqueue(kind: 'queue' | 'attendance', action: string, data: Record<string, unknown>) {
    if (!userId || !wid) throw new Error('Sign in required')
    const item: OutboxAction = {
      id: randomUUID(),
      wedding: wid,
      kind,
      action,
      data,
      stamp: new Date().toISOString(),
    }
    const next = [...outRef.current, item]
    outRef.current = next
    await persist(userId, next)
    setOutbox(next)
  }
  async function discard(id: string) {
    if (!userId || busy.current) return
    const next = outRef.current.filter((x) => x.id !== id)
    outRef.current = next
    await persist(userId, next)
    setOutbox(next)
    setFailure('')
  }
  const bundle = useQuery({
    queryKey: ['bundle', userId ?? 'anonymous', wid, code, online],
    enabled: !!wid && online !== null,
    networkMode: 'always',
    queryFn: () =>
      cached('bundle:' + (userId ?? 'anonymous') + ':' + wid, online === true, async () => {
        const view = await rpc<{ wedding: Wedding; programme: Programme[]; member: boolean }>(
          'wedding_view',
          { w: wid, c: code },
        )
        const memberships = userId ? await rows<any>('memberships', ['user_id', userId]) : []
        const roles = memberships.filter((m) => m.wedding_id === wid).map((m) => m.role as Role)
        if (userId && (await rpc<boolean>('is_admin')) === true) roles.push('site_admin')
        if (userId && view.wedding.owner_id === userId && !roles.includes('couple')) roles.push('couple')
        const filter: ['wedding_id', string] = ['wedding_id', wid!]
        const read = <T>(permission: Parameters<typeof can>[1], table: string, cols = '*'): Promise<T[]> =>
          can(roles, permission) ? rows<T>(table, filter, cols) : Promise.resolve([])
        const [registrations, guests, attendance, tasks, budget, payments, pledges, team, invites, requests] =
          await Promise.all([
            can(roles, 'queue')
              ? rows<Registration>('registrations', filter, registrationColumns)
              : userId
                ? rows<Registration>('registrations', ['user_id', userId], registrationColumns).then((a) =>
                    a.filter((r) => r.wedding_id === wid),
                  )
                : [],
            can(roles, 'attendance')
              ? rows<Guest>('guests', filter)
              : can(roles, 'guests')
                ? rows<Guest>('guests', filter)
                : userId
                  ? rows<Guest>('guests', ['user_id', userId]).then((a) =>
                      a.filter((g) => g.wedding_id === wid),
                    )
                  : [],
            read<any>('attendance', 'attendance'),
            read<any>('checklist', 'tasks'),
            read<any>('budget', 'budget'),
            read<any>('budget', 'payments'),
            read<any>('pledges', 'pledges'),
            read<any>('team', 'memberships'),
            read<any>('team', 'invitations'),
            read<any>('guests', 'access_requests'),
          ])
        return {
          ...view,
          roles,
          myTasks: userId ? await rows<any>('tasks', ['assigned_to', userId]).then((a) => a.filter((x) => x.wedding_id === wid)) : [],
          registrations,
          guests,
          attendance,
          tasks,
          budget,
          payments,
          pledges,
          memberships: team,
          invitations: invites,
          requests,
        } as Bundle
      }),
    refetchInterval: (query) => {
      if (!online || !wid) return false
      const roles = query.state.data?.roles ?? []
      return can(roles, 'queue') || can(roles, 'attendance') ? (realtimeConnected ? 15000 : 1500) : 60000
    },
  })
  const needsRealtime =
    !!bundle.data && (can(bundle.data.roles, 'queue') || can(bundle.data.roles, 'attendance'))
  useEffect(() => {
    if (!wid || !online || !needsRealtime) return
    const channel = db
      .channel('wedding:' + wid)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'queue_events', filter: 'wedding_id=eq.' + wid },
        () => {
          void query.invalidateQueries({ queryKey: ['bundle', userId ?? 'anonymous', wid] })
        },
      )
      .subscribe((status) => setRealtimeConnected(status === 'SUBSCRIBED'))
    return () => {
      setRealtimeConnected(false)
      void db.removeChannel(channel)
    }
  }, [wid, online, userId, query, needsRealtime])
  let data = bundle.data
  if (data) {
    let registrations = data.registrations
    let paused = data.wedding.paused
    let attendance = [...data.attendance]
    for (const item of outbox.filter((x) => x.wedding === wid)) {
      if (item.kind === 'queue') {
        registrations = optimisticQueue(
          registrations,
          item.action || '',
          item.action === 'walkin' ? { ...item.data, id: item.id, wedding_id: item.wedding } : item.data,
        )
        if (item.action === 'pause') paused = !paused
      } else {
        attendance = attendance.filter((a) => a.guest_id !== item.data.g)
        attendance.push({
          guest_id: item.data.g,
          checked_at: item.data.present ? item.stamp : null,
          updated_at: item.stamp,
        })
      }
    }
    data = { ...data, registrations, attendance, wedding: { ...data.wedding, paused } }
  }
  return {
    data,
    loading: bundle.isLoading && !!wid,
    error: bundle.error,
    online: online !== false,
    outbox,
    failure,
    syncing,
    enqueue,
    discard,
    flush,
    refresh: () => query.invalidateQueries({ queryKey: ['bundle'] }),
  }
}
export async function clearUserCache(userId: string) {
  const keys = await AsyncStorage.getAllKeys()
  await AsyncStorage.multiRemove(
    keys.filter((k) => k.startsWith('zikomo:cache:bundle:' + userId + ':') || k === 'zikomo:home:' + userId),
  )
}
