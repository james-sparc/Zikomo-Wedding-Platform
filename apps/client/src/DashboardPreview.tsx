import { ThemeToggle, useTheme } from './Theme'
import React, { useState } from 'react'
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { Brand, serif } from './DesignComponents'
import { DashboardHero, DashboardStats, OverviewPanels, type QueuePerson } from './DashboardCards'
import { ReportsPanel } from './ReportsPanel'
import { Button, Card, Icon, Label, palette as p, s, type IconName } from './ui'

const items: { name: string; icon: IconName }[] = [
  { name: 'Overview', icon: 'grid-outline' }, { name: 'Procession', icon: 'gift-outline' },
  { name: 'Guest list', icon: 'people-outline' }, { name: 'Programme', icon: 'calendar-outline' },
  { name: 'Reports', icon: 'bar-chart-outline' }, { name: 'Invitation & QR', icon: 'qr-code-outline' },
  { name: 'Settings', icon: 'settings-outline' },
]
const initialQueue: QueuePerson[] = [
  { id: '1', name: 'The Okafor Family', people: 4, song: 'Essence — Wizkid ft. Tems', song_approved: true },
  { id: '2', name: 'Amara & Kofi Mensah', people: 2, song: 'Love Nwantiti — CKay', song_approved: false },
  { id: '3', name: 'Auntie Grace', people: 1, song: '', song_approved: true },
]
const guests = [
  { id: '1', name: 'Adaeze Okafor', status: 'attended', table_number: '04' },
  { id: '2', name: 'Kwame Mensah', status: 'attended', table_number: '02' },
  { id: '3', name: 'Nana Boateng', status: 'confirmed', table_number: '08' },
]
export function DashboardPreview({ initialPage = 'Overview' }: { initialPage?: string }) {
  useTheme()
  const router = useRouter()
  const wide = useWindowDimensions().width >= 900
  const [page, setPage] = useState(initialPage)
  const [queue, setQueue] = useState(initialQueue)
  const [paused, setPaused] = useState(false)
  const [menu, setMenu] = useState(false)
  const [notice, setNotice] = useState('')
  const visit = (name: string) => { setPage(name); setMenu(false); setNotice('') }
  const approve = (id: string) => setQueue((q) => q.map((r) => r.id === id ? { ...r, song_approved: true } : r))
  const nav = <View style={{ gap: 4 }}>
    {items.map((n) => <Pressable key={n.name} accessibilityRole="button" onPress={() => visit(n.name)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, minHeight: 43, borderRadius: 9, backgroundColor: page === n.name ? p.soft : 'transparent' }}>
      <Icon name={n.icon} color={page === n.name ? p.teal : p.muted} size={19} />
      <Text style={{ color: page === n.name ? p.teal : p.muted, fontFamily: 'Figtree_600SemiBold', fontSize: 15 }}>{n.name}</Text>
    </Pressable>)}
  </View>
  const sidebar = <View style={{ gap: 17 }}>
    <Pressable onPress={() => router.push('/')} accessibilityRole="button"><Brand /></Pressable>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: p.white, borderWidth: 1, borderColor: p.line, borderRadius: 10, padding: 10 }}>
      <View style={{ backgroundColor: p.soft, borderRadius: 8, padding: 9 }}><Icon name="calendar-outline" color={p.teal} /></View>
      <View style={{ flex: 1 }}><Text style={s.fieldLabel}>Okafor–Mensah</Text><Label style={{ fontSize: 12 }}>Wedding workspace</Label></View>
      <Icon name="chevron-down" color={p.muted} size={15} />
    </View>
    <Label style={{ fontSize: 11, letterSpacing: 1.6 }}>WORKSPACE</Label>{nav}
  </View>
  return <View style={{ flex: 1, flexDirection: 'row', backgroundColor: p.paper }}>
    {wide && <View style={{ width: 244, padding: 18, backgroundColor: p.white, borderRightWidth: 1, borderColor: p.line, justifyContent: 'space-between' }}>
      {sidebar}
      <View style={{ borderTopWidth: 1, borderColor: p.line, paddingTop: 14, gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={() => { visit('Help'); setNotice('Explore the sample workspace using the navigation. Sign in to manage your own events.') }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: p.soft, borderRadius: 9, padding: 10 }}>
          <Icon name="help-circle-outline" color={p.teal} /><View style={{ flex: 1 }}><Text style={s.fieldLabel}>Need a hand?</Text><Label style={{ fontSize: 12 }}>Explore workspace help</Label></View>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/login')} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6 }}>
          <View style={{ backgroundColor: p.soft, borderRadius: 20, padding: 10 }}><Text style={{ color: p.teal }}>JS</Text></View>
          <View style={{ flex: 1 }}><Text style={s.fieldLabel}>James Simbi</Text><Label style={{ fontSize: 12 }}>Preview organiser</Label></View>
          <Icon name="ellipsis-horizontal" color={p.muted} />
        </Pressable>
      </View>
    </View>}
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ minHeight: 66, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: p.white, borderBottomWidth: 1, borderColor: p.line }}>
        {wide ? <Label>My events  ›  Okafor–Mensah</Label> : <Button kind="plain" icon="menu-outline" onPress={() => setMenu(!menu)}>Menu</Button>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ThemeToggle />
          {wide && <><Label style={{ color: p.teal }}>● Preview</Label>
            <Button kind="secondary" icon="share-outline" onPress={() => { setNotice('Sign in to share invitations from your own workspace.'); setPage('Overview') }}>Share invite</Button></>}
          <Button kind="secondary" onPress={() => router.push('/register?next=create')}>Create account</Button>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 1200, alignSelf: 'center', padding: wide ? 24 : 16, gap: 16 }}>
        {!wide && menu && <Card>{sidebar}</Card>}
        <View style={{ gap: 5 }}>
          <Label style={{ color: p.teal, fontSize: 11, letterSpacing: 1.6, fontFamily: 'Figtree_700Bold' }}>SATURDAY, 24 OCTOBER 2026  ·  ACCRA, GHANA</Label>
          <Text style={{ color: p.ink, fontFamily: serif, fontSize: wide ? 37 : 31 }}>{page === 'Overview' ? 'Your day, beautifully in sync.' : page}</Text>
          <Label>{page === 'Overview' ? 'A little overview of everything happening today.' : 'Okafor–Mensah · Wedding workspace'}</Label>
          {!wide && <Label>Preview data</Label>}
        </View>
        {page === 'Overview' ? <>
          <DashboardHero photo title={"Two hearts.\nOne beautiful beginning."} dateBadge={{ month: 'OCT', day: '24', year: '2026' }} subtitle="Akosua & James — we’re so glad you’re here." meta="Ceremony at 4:00 PM  ·  Labadi Beach Hotel" kicker="TODAY IS THE DAY" />
          <DashboardStats stats={[
            { label: 'Guests checked in', value: 186, total: 240, note: '+8 today', icon: 'people-outline', tone: 'green' },
            { label: 'Procession registrations', value: 12, total: 30, note: 'Registration open', icon: 'gift-outline', tone: 'rose' },
            { label: 'On today’s programme', value: 6, note: 'Coming up', icon: 'calendar-outline', tone: 'gold' },
          ]} />
          <OverviewPanels queue={queue} guests={guests} checked={186} total={240} paused={paused}
            onQueue={() => visit('Procession')} onGuests={() => visit('Guest list')} onApprove={approve}
            onSkip={() => { setQueue((q) => q.length ? [...q.slice(1), q[0]] : q); setNotice('Group skipped in preview') }}
            onDone={() => { setQueue((q) => q.slice(1)); setNotice('Group marked done in preview') }}
            onPause={() => { setPaused(!paused); setNotice(paused ? 'Preview resumed' : 'Preview paused') }} />
        </> : page === 'Reports' ? <ReportsPanel preview /> : page === 'Procession' ?
          <OverviewPanels queue={queue} checked={186} total={240} paused={paused} onQueue={() => visit('Overview')} onGuests={() => visit('Guest list')}
            onApprove={approve} onSkip={() => setQueue((q) => q.length ? [...q.slice(1), q[0]] : q)}
            onDone={() => setQueue((q) => q.slice(1))} onPause={() => setPaused(!paused)} /> :
          page === 'Guest list' ? <OverviewPanels guests={guests} checked={186} total={240} paused={paused} onQueue={() => visit('Procession')} onGuests={() => visit('Overview')} /> :
          <Card><Label>{page === 'Programme' ? '4:00 PM · Ceremony' : 'This is a sample workspace.'}</Label>
            {page === 'Programme' && <><Label>6:30 PM · Gift procession</Label><Label>7:15 PM · First dance</Label></>}
            <Button onPress={() => router.push('/register?next=create')}>Create your own workspace</Button></Card>}
        {!!notice && <Label>{notice}</Label>}
        {page !== 'Overview' && <Button kind="plain" onPress={() => visit('Overview')}>Back to overview</Button>}
      </ScrollView>
    </View>
  </View>
}
