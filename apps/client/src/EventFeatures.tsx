import React, { useEffect, useState } from 'react'
import { Platform, Text, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Clipboard from 'expo-clipboard'
import { zonedInstant, type Wedding } from '@zikomo/domain'
import { db, errorMessage, loadConnection, rpc } from './api'
import { QR, Scanner } from './flows'
import { AuthSheet } from './auth'
import { useChallenge } from './challenge'
import { isTauri } from './tauri'
import { Button, Card, Empty, Form, Label, Sheet, Title, s } from './ui'

type Room = { id: string; name: string; active: boolean; token?: string; count?: number }
type RoomInfo = { room: string; wedding_id: string; event: string }
type Entry = { name: string; room: string; already_present: boolean }
export const eventTypes = ['Wedding', 'Conference', 'Meeting', 'Workshop', 'Birthday', 'Festival', 'Corporate', 'Community', 'Religious', 'Other']
const receiptKey = (id: string) => 'zikomo:event-guest:' + id
export function roomToken(raw: string) {
  const value = raw.match(/\/room\/([a-f0-9]{32})(?:[/?#]|$)/i)?.[1]
  return value?.toLowerCase() ?? (/^[a-f0-9]{32}$/i.test(raw.trim()) ? raw.trim().toLowerCase() : '')
}
function roomLink(token: string) {
  if (isTauri() && !process.env.EXPO_PUBLIC_WEB_URL) return 'zikomo://room/' + token
  const base = process.env.EXPO_PUBLIC_WEB_URL || (Platform.OS === 'web' ? window.location.origin : '')
  return base ? base.replace(/\/$/, '') + '/room/' + token : 'zikomo://room/' + token
}
function guestToken(raw: string) {
  const value = raw.trim().replace(/^zikomo:guest:/i, '')
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : ''
}
export function CreateEventSheet({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  return (
    <Sheet title="Create event" onClose={onClose}>
      <Form
        fields={[
          { key: 'event_type', label: 'Event type', type: 'select', options: eventTypes, required: true },
          { key: 'names', label: 'Event name', required: true },
          { key: 'date', label: 'Date and time', required: true, placeholder: 'YYYY-MM-DD HH:mm' },
          { key: 'venue', label: 'Venue', required: true },
          { key: 'country', label: 'Country', required: true },
          { key: 'region', label: 'Region', required: true },
          { key: 'timezone', label: 'Time zone', required: true },
          { key: 'visibility', label: 'Visibility', type: 'select', options: ['private', 'public'] },
          { key: 'access_type', label: 'Access', type: 'select', options: ['open', 'invite'] },
        ]}
        initial={{ country: 'Malawi', timezone: 'Africa/Blantyre', visibility: 'private', access_type: 'open' }}
        button="Create event"
        submit={async (v) => {
          const id = await rpc<string>('create_event', {
            d: { ...v, event_type: v.event_type.toLowerCase(), starts_at: zonedInstant(v.date, v.timezone), currency: 'MWK', language: 'en' },
          })
          onCreated(id)
        }}
      />
    </Sheet>
  )
}
export function EventRegistrationSheet({
  event, code, onClose, embedded = false,
}: { event: Wedding; code: string; onClose: () => void; embedded?: boolean }) {
  const [receipt, setReceipt] = useState<{ guest_token: string; name: string } | null>(null)
  const challenge = useChallenge()
  useEffect(() => {
    void AsyncStorage.getItem(receiptKey(event.id)).then((token) => {
      if (token) setReceipt({ guest_token: token, name: 'Registered attendee' })
    })
  }, [event.id])
  const content = <>
      <Title>{event.names}</Title>
      {receipt ? (
        <>
          <Label>Registration complete. Save this QR code for entry.</Label>
          <View style={{ alignItems: 'center' }}><QR value={receipt.guest_token} /></View>
          <Label>{receipt.name}</Label>
          <Button onPress={onClose}>Done</Button>
        </>
      ) : (
        <>
          <Form
            fields={[{ key: 'name', label: 'Your name', required: true }]}
            button="Register"
            submit={async (v) => {
              const ticket = await challenge.request('register')
              const result = await rpc<{ guest_token: string; name: string }>('register_event_guest', {
                c: code || event.id, guest_name: v.name, ticket,
              })
              await AsyncStorage.setItem(receiptKey(event.id), result.guest_token)
              setReceipt(result)
            }}
          />
          {challenge.challenge}
        </>
      )}
    </>
  return embedded ? <View style={{ gap: 14 }}>{content}</View> : <Sheet title="Register for event" onClose={onClose}>{content}</Sheet>
}
export function RoomsPanel({ weddingId, staff, owner }: { weddingId: string; staff: boolean; owner: boolean }) {
  const [rooms, setRooms] = useState<Room[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [mode, setMode] = useState<'create' | 'scan' | 'qr' | null>(null)
  const [selected, setSelected] = useState<Room | null>(null)
  async function refresh() {
    try { setRooms(await rpc<Room[]>('room_list', { w: weddingId })); setError('') }
    catch (e) { setError(errorMessage(e)) }
  }
  useEffect(() => { void refresh() }, [weddingId])
  if (mode === 'scan' && selected) return (
    <Scanner onClose={() => setMode(null)} onCode={(raw) => {
      const token = guestToken(raw)
      if (!token) { setError('Invalid attendee QR'); setMode(null); return }
      void rpc<Entry>('room_staff_check_in', { w: weddingId, room_id: selected.id, guest_token: token })
        .then((r) => { setMessage(r.name + ' · ' + r.room + (r.already_present ? ' · Already present' : ' · Present')); setError(''); return refresh() })
        .catch((e) => setError(errorMessage(e)))
    }} />
  )
  return (
    <Card>
      <Title>Rooms and attendance</Title>
      {!!message && <Label>{message}</Label>}
      {!!error && <Text style={s.error}>{error}</Text>}
      {!rooms.length && <Empty text="No rooms yet" />}
      {rooms.map((r) => (
        <Card key={r.id}>
          <Title>{r.name}</Title>
          <Label>{r.active ? 'Active' : 'Inactive'}{staff ? ' · ' + (r.count ?? 0) + ' present' : ''}</Label>
          {staff && r.active && (
            <>
              <Button onPress={() => { setSelected(r); setMode('scan') }}>Scan attendee QR</Button>
              <Button kind="secondary" onPress={() => { setSelected(r); setMode('qr') }}>Room QR</Button>
            </>
          )}
          {owner && <Button kind="plain" onPress={() => {
            void rpc('room_manage', { w: weddingId, room_name: r.name, room_id: r.id, enabled: !r.active })
              .then(refresh).catch((e) => setError(errorMessage(e)))
          }}>{r.active ? 'Deactivate' : 'Activate'}</Button>}
        </Card>
      ))}
      {owner && <Button onPress={() => setMode('create')}>Add room</Button>}
      {mode === 'create' && <Sheet title="Add room" onClose={() => setMode(null)}>
        <Form fields={[{ key: 'name', label: 'Room name', required: true }]} submit={async (v) => {
          await rpc('room_manage', { w: weddingId, room_name: v.name })
          setMode(null); await refresh()
        }} />
      </Sheet>}
      {mode === 'qr' && selected?.token && <Sheet title={selected.name + ' · Room QR'} onClose={() => setMode(null)}>
        <Label>Display this code at the room entrance for self check-in.</Label>
        <View style={{ alignItems: 'center' }}><QR value={roomLink(selected.token)} /></View>
        <Button onPress={() => void Clipboard.setStringAsync(roomLink(selected.token!))}>Copy room link</Button>
      </Sheet>}
    </Card>
  )
}
export function RoomEntry({ token, expectedEvent }: { token: string; expectedEvent?: string }) {
  const [info, setInfo] = useState<RoomInfo | null>(null)
  const [entry, setEntry] = useState<Entry | null>(null)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [auth, setAuth] = useState(false)
  useEffect(() => {
    let active = true
    let unsubscribe = () => {}
    void (async () => {
      try {
        await loadConnection()
        const { data } = await db.auth.getSession()
        if (!active) return
        setSignedIn(!!data.session)
        const sub = db.auth.onAuthStateChange((_e, session) => { if (active) setSignedIn(!!session) })
        unsubscribe = () => sub.data.subscription.unsubscribe()
        const result = await rpc<RoomInfo>('room_info', { room_token: token })
        if (!active) return
        if (expectedEvent && result.wedding_id !== expectedEvent) throw new Error('Room belongs to another event')
        setInfo(result)
      } catch (e) { if (active) setError(errorMessage(e)) }
      finally { if (active) setReady(true) }
    })()
    return () => { active = false; unsubscribe() }
  }, [token, expectedEvent])
  return (
    <Card>
      <Title>Room check-in</Title>
      {!ready && <Label>Loading room…</Label>}
      {info && <><Label>{info.event}</Label><Title>{info.room}</Title></>}
      {!!error && <Text style={s.error}>{error}</Text>}
      {entry ? <Label>{entry.name + ' · ' + entry.room + (entry.already_present ? ' · Already present' : ' · Present')}</Label> :
        info && <Button onPress={() => {
          void (async () => {
            try {
              const saved = await AsyncStorage.getItem(receiptKey(info.wedding_id))
              const result = await rpc<Entry>('room_self_check_in', { room_token: token, guest_token: saved || null })
              setEntry(result); setError('')
            } catch (e) { setError(errorMessage(e)) }
          })()
        }}>Check myself in</Button>}
      {!signedIn && !entry && <Button kind="secondary" onPress={() => setAuth(true)}>Sign in</Button>}
      {auth && <AuthSheet t={(x) => x} onClose={() => setAuth(false)} />}
    </Card>
  )
}
