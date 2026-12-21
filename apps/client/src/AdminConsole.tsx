import React, { useEffect, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { db, errorMessage, rpc } from './api'
import { Brand, serif } from './DesignComponents'
import { ThemeToggle, useTheme } from './Theme'
import { Button, Card, Label, Sheet, palette as p, s } from './ui'

type Person = { id: string; name: string; email: string | null; admin: boolean }
type EventRow = { id: string; names: string; kind: string; starts_at: string; removed: boolean }
type Directory = { people: Person[]; events: EventRow[]; people_total: number; events_total: number }
export function AdminConsole() {
  useTheme()
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [offset, setOffset] = useState(0)
  const [pending, setPending] = useState<{ action: 'user' | 'event'; id: string; value: boolean; label: string } | null>(null)
  const [message, setMessage] = useState('')
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSignedIn(!!data.session)).finally(() => setReady(true))
  }, [])
  const query = useQuery({ queryKey: ['admin-directory', offset], enabled: ready && signedIn,
    queryFn: () => rpc<Directory>('admin_directory', { offset_n: offset, limit_n: 50 }) })
  async function apply() {
    if (!pending) return
    try {
      await rpc(pending.action === 'user' ? 'admin_set_user' : 'admin_set_event',
        pending.action === 'user' ? { target_id: pending.id, enabled: pending.value } : { target_id: pending.id, removed_state: pending.value })
      setPending(null); setMessage('Change saved'); await query.refetch()
    } catch (e) { setMessage(errorMessage(e)); setPending(null) }
  }
  return <ScrollView style={{ flex: 1, backgroundColor: p.paper }} contentContainerStyle={{ padding: 24, gap: 16, maxWidth: 1100, width: '100%', alignSelf: 'center' }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <Brand /><View style={{ flexDirection: 'row', gap: 8 }}><ThemeToggle /><Button kind="secondary" onPress={() => router.push('/dashboard')}>Dashboard</Button></View>
    </View>
    <Label style={{ color: p.teal, letterSpacing: 1.5 }}>PLATFORM</Label>
    <Text style={{ color: p.ink, fontFamily: serif, fontSize: 36 }}>Site administration</Text>
    <Label>Manage accounts, platform administrators and event listings.</Label>
    {!!message && <Label>{message}</Label>}
    {ready && !signedIn && <Button onPress={() => router.push('/login')}>Sign in</Button>}
    {query.error && <Card><Label>{errorMessage(query.error)}</Label><Button kind="secondary" onPress={() => void query.refetch()}>Retry</Button></Card>}
    {query.data && <>
      <Card><Text style={s.fieldLabel}>Accounts · {query.data.people_total}</Text>
        {query.data.people.map((u) => <View key={u.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 120 }}><Text style={s.fieldLabel}>{u.name || 'Member'}</Text><Label>{u.email || u.id} {u.admin ? '· Site admin' : ''}</Label></View>
          <Button kind="secondary" onPress={() => setPending({ action: 'user', id: u.id, value: !u.admin, label: (u.admin ? 'Remove site admin access for ' : 'Grant site admin access to ') + (u.name || u.id) })}>
            {u.admin ? 'Revoke admin' : 'Grant admin'}</Button>
        </View>)}
      </Card>
      <Card><Text style={s.fieldLabel}>Events · {query.data.events_total}</Text>
        {query.data.events.map((e) => <View key={e.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 120 }}><Text style={s.fieldLabel}>{e.names}</Text><Label>{e.kind} · {e.removed ? 'Removed' : 'Active'}</Label></View>
          {!e.removed && <Button kind="plain" onPress={() => router.push({ pathname: '/dashboard', params: { event: e.id } })}>Open</Button>}
          <Button kind="secondary" onPress={() => setPending({ action: 'event', id: e.id, value: !e.removed, label: (e.removed ? 'Restore ' : 'Remove ') + e.names })}>{e.removed ? 'Restore' : 'Remove'}</Button>
        </View>)}
      </Card>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button kind="secondary" disabled={offset === 0} onPress={() => setOffset(Math.max(0, offset - 50))}>Previous</Button>
        <Button kind="secondary" disabled={offset + 50 >= Math.max(query.data.people_total, query.data.events_total)} onPress={() => setOffset(offset + 50)}>Next</Button>
        <Button kind="plain" onPress={() => router.push('/admin/reports')}>Platform reports</Button>
      </View>
    </>}
    {pending && <Sheet title="Confirm change" onClose={() => setPending(null)}><Label>{pending.label}?</Label>
      <Button kind="danger" onPress={() => void apply()}>Confirm</Button><Button kind="secondary" onPress={() => setPending(null)}>Cancel</Button>
    </Sheet>}
  </ScrollView>
}
