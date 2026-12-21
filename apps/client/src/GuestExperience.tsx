import { ThemeToggle, useTheme } from './Theme'
import React, { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { formatDate, formatTime, type Programme, type Wedding } from '@gather/domain'
import { Brand, PhotoBackground, serif } from './DesignComponents'
import { RegisterSheet } from './flows'
import { EventRegistrationSheet } from './EventFeatures'
import { configured, db, errorMessage, rpc } from './api'
import { useChallenge } from './challenge'
import { Button, Card, Form, Label, palette as p, s } from './ui'

export function GuestExperience({ code = '' }: { code?: string }) {
  useTheme()
  const router = useRouter()
  const { width, height } = useWindowDimensions()
  const wide = width >= 850
  const challenge = useChallenge()
  const [event, setEvent] = useState<Wedding | null>(null)
  const [programme, setProgramme] = useState<Programme[]>([])
  const [error, setError] = useState('')
  const [member, setMember] = useState(false)
  const [accessNotice, setAccessNotice] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    let active = true
    setEvent(null); setProgramme([]); setError('')
    if (!code) { setLoading(false); return }
    async function load() {
      setLoading(true)
      try {
        if (!configured) throw new Error('Connect the database from the home page to look up invitations.')
        const ticket = await challenge.request('lookup')
        const w = await rpc<Wedding | null>('lookup_wedding', { c: code, ticket })
        if (!w) throw new Error('Invitation not found')
        const view = await rpc<{ programme: Programme[]; member: boolean }>('wedding_view', { w: w.id, c: code })
        if (active) { setEvent(w); setProgramme(view.programme ?? []); setMember(!!view.member) }
      } catch (e) { if (active) setError(errorMessage(e)) }
      finally { if (active) setLoading(false) }
    }
    void load()
    return () => { active = false }
  }, [code])
  async function requestAccess() {
    setError('')
    try {
      const { data } = await db.auth.getSession()
      if (!data.session) { router.push({ pathname: '/login', params: { next: 'guest', code } }); return }
      const result = await rpc<{ access: string }>('join_wedding', { c: code })
      if (result.access === 'granted') { setMember(true); setAccessNotice('Access granted') }
      else setAccessNotice('Access request sent')
    } catch (e) { setError(errorMessage(e)) }
  }
  const home = () => router.push('/')
  return <ScrollView style={{ flex: 1, backgroundColor: p.paper }} contentContainerStyle={{ flexGrow: 1 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 68, paddingHorizontal: wide ? 32 : 16, gap: 10, backgroundColor: p.white, borderBottomWidth: 1, borderColor: p.line }}>
      <Pressable accessibilityRole="button" onPress={home}><Brand /></Pressable>
      {wide && <Label>A day made of moments</Label>}
      <View style={{ flexDirection: 'row', gap: 8 }}><ThemeToggle /><Button kind="secondary" onPress={() => router.push('/dashboard')}>Organizer view</Button></View>
    </View>
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', maxWidth: 1400, width: '100%', alignSelf: 'center' }}>
      <PhotoBackground source={event?.cover_url ? { uri: db.storage.from('wedding-covers').getPublicUrl(event.cover_url).data.publicUrl } : require('../assets/wedding-couple.jpg')} focus={event?.cover_url || event?.kind === 'event' ? undefined : .64} artwork={event?.kind === 'event' && !event.cover_url} strong
        style={{ width: wide ? '43%' : '100%', height: wide ? Math.max(520, height - 68) : 260, justifyContent: 'space-between', padding: wide ? 32 : 20 }}>
        <View style={{ alignSelf: 'flex-start', borderRadius: 16, backgroundColor: 'rgba(34,53,40,.7)', paddingHorizontal: 10, paddingVertical: 6 }}>
          <Text style={{ color: '#e7d7b9', fontSize: 11, letterSpacing: 1 }}>{event ? formatDate(event.starts_at, event.timezone).toUpperCase() : 'GUEST EXPERIENCE'}</Text>
        </View>
        <View style={{ gap: 9, marginTop: 24 }}>
          {!!event && <Text style={{ color: '#e7d7b9', fontFamily: serif, fontSize: 22, fontStyle: 'italic' }}>{event.names}</Text>}
          <Text style={{ color: '#fff', fontFamily: serif, fontSize: wide ? 46 : 31, lineHeight: wide ? 51 : 36 }}>
            {!event || event.kind === 'event' ? 'Your place at the event.' : 'A little love,\na little celebration.'}
          </Text>
          <Text style={{ color: '#f1ede4', fontSize: 16 }}>{event ? 'We can’t wait to celebrate with you.' : 'Your invitation brings the details together.'}</Text>
          {event && <Text style={{ color: '#e7d7b9', fontSize: 14, marginTop: 8 }}>{event.venue} · {event.region}, {event.country}</Text>}
        </View>
      </PhotoBackground>
      <View style={{ flex: 1, minWidth: 0, padding: wide ? 42 : 18, gap: 18, backgroundColor: p.white }}>
        <View style={{ gap: 6 }}>
          <Label style={{ color: p.teal, fontSize: 11, letterSpacing: 1.5 }}>{event ? 'YOUR INVITATION' : 'GUEST ACCESS'}</Label>
          <Text style={{ color: p.ink, fontFamily: serif, fontSize: 36 }}>{event ? (event.kind === 'event' ? 'Join the event' : 'Join the celebration') : 'Find your event'}</Text>
          <Label>{event ? 'Save your place with the details below.' : 'Enter the invitation code shared by your organiser.'}</Label>
        </View>
        {loading && <Label>Finding your invitation…</Label>}
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        {event ? <>
          {!!programme.length && <Card>
            <Text style={s.fieldLabel}>Public programme</Text>
            {programme.map((item) => <View key={item.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 5 }}>
              <Label style={{ color: p.teal }}>{formatTime(item.starts_at, event.timezone)}</Label><Text style={s.fieldLabel}>{item.title}</Text>
            </View>)}
          </Card>}
          {event.access_type === 'invite' && !member ?
            <Card><Label>This event requires an invitation or organiser approval.</Label>
              <Button onPress={() => void requestAccess()}>Request access</Button>{!!accessNotice && <Label>{accessNotice}</Label>}</Card> :
            event.kind === 'event' && event.access_type === 'invite' ?
            <Button onPress={() => router.push({ pathname: '/dashboard', params: { event: event.id } })}>Open event</Button> :
            event.kind === 'event' ?
            <EventRegistrationSheet event={event} code={code} embedded onClose={home} /> :
            <RegisterSheet w={event} code={code} embedded onClose={home} t={(v) => v} />}
          <Button kind="plain" onPress={() => router.push('/guest')}>Use another invitation</Button>
        </> : !loading && <Form fields={[{ key: 'code', label: 'Invitation code', required: true, placeholder: 'Enter your code' }]}
          button="Find invitation" submit={async (v) => {
            const raw = String(v.code).trim()
            const value = (raw.match(/\/join\/([^/?#]+)/)?.[1] ?? raw).toUpperCase()
            if (!/^[A-Z0-9]{8,32}$/.test(value)) throw new Error('Enter a valid invitation code')
            router.setParams({ code: value })
          }} />}
        <Button kind="plain" onPress={home}>Back to home</Button>
      </View>
    </View>
    {challenge.challenge}
  </ScrollView>
}
