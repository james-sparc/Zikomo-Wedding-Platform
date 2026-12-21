import React from 'react'
import { Text, View, useWindowDimensions } from 'react-native'
import { Button, Card, Icon, Label, palette as p, s, type IconName } from './ui'
import { PhotoBackground, serif } from './DesignComponents'
import { DesignArtwork } from './DesignArtwork'

export function DashboardHero({ title, subtitle, meta, cover, photo = false, kicker = 'TODAY’S EVENT', dateBadge }: {
  title: string; subtitle: string; meta: string; cover?: string; photo?: boolean; kicker?: string; dateBadge?: { month: string; day: string; year: string }
}) {
  const wide = useWindowDimensions().width >= 700
  return <View style={{ height: 230, borderRadius: 13, overflow: 'hidden', backgroundColor: p.deep }}>
    {cover || photo ? <PhotoBackground source={cover ? { uri: cover } : require('../assets/wedding-couple.jpg')} strong style={{ flex: 1 }}>
      <View />
    </PhotoBackground> : <DesignArtwork compact />}
    <View style={{ position: 'absolute', left: 24, right: 24, bottom: 22, gap: 6 }}>
      <Text style={{ color: '#e4d1a9', fontSize: 11, letterSpacing: 1.6, fontFamily: 'Figtree_700Bold' }}>●  {kicker}</Text>
      <Text style={{ color: '#fff', fontFamily: serif, fontSize: 34, lineHeight: 39, maxWidth: 480 }}>{title}</Text>
      <Text style={{ color: '#f0ede4', fontSize: 15 }}>{subtitle}</Text>
      <Text style={{ color: '#e0dbcb', fontSize: 13, marginTop: 3 }}>◷  {meta}</Text>
    </View>
    {wide && dateBadge && <View style={{ position: 'absolute', right: 20, bottom: 20, width: 64, paddingVertical: 9, alignItems: 'center', borderRadius: 9, backgroundColor: 'rgba(36,55,42,.74)', borderColor: 'rgba(255,255,255,.35)', borderWidth: 1 }}>
      <Text style={{ color: '#e7d7b9', fontSize: 11 }}>{dateBadge.month}</Text>
      <Text style={{ color: 'white', fontFamily: serif, fontSize: 27 }}>{dateBadge.day}</Text>
      <Text style={{ color: '#e7d7b9', fontSize: 11 }}>{dateBadge.year}</Text>
    </View>}
  </View>
}

export type Stat = { label: string; value: number; total?: number; note: string; icon: IconName; tone: 'green' | 'rose' | 'gold' }
export function DashboardStats({ stats }: { stats: Stat[] }) {
  const wide = useWindowDimensions().width >= 740
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: wide ? 12 : 9 }}>
    {stats.map((m, index) => {
      const color = m.tone === 'rose' ? '#9d604e' : m.tone === 'gold' ? '#8c7041' : p.teal
      const tint = m.tone === 'rose' ? '#f5e7df' : m.tone === 'gold' ? '#f4edda' : p.soft
      return <View key={m.label} style={{ flexGrow: 1, flexBasis: wide ? 0 : index === 2 ? '100%' : '46%', borderRadius: 11, borderWidth: 1, borderColor: p.line, backgroundColor: p.white, padding: wide ? 16 : 11, gap: 7 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          <View style={{ backgroundColor: tint, borderRadius: 8, padding: 8 }}><Icon name={m.icon} color={color} size={18} /></View>
          <Label style={{ color, fontSize: 12 }}>{m.note}</Label>
        </View>
        <Text style={{ fontFamily: serif, color: p.ink, fontSize: wide ? 32 : 26 }}>{m.value}<Text style={{ color: p.muted, fontSize: 18 }}>{m.total !== undefined ? ' / ' + m.total : ''}</Text></Text>
        <Label>{m.label}</Label>
        {m.total !== undefined && <View style={{ height: 5, backgroundColor: tint, borderRadius: 3, overflow: 'hidden' }}>
          <View style={{ width: (Math.min(1, m.value / Math.max(1, m.total)) * 100 + '%') as any, backgroundColor: color, height: 5 }} />
        </View>}
      </View>
    })}
  </View>
}
export type QueuePerson = { id: string; name: string; people: number; song: string; song_approved: boolean }
export type GuestPerson = { id: string; name: string; status: string; table_number?: string | null }
function Avatar({ name, index = 0 }: { name: string; index?: number }) {
  const colors = ['#e0ebe0', '#f2e8d5', '#f3e3dd']
  return <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors[index % 3], alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: '#425b48', fontFamily: 'Figtree_700Bold', fontSize: 12 }}>{name.split(' ').slice(0, 2).map((x) => x[0]).join('').toUpperCase()}</Text>
  </View>
}
export function OverviewPanels({ queue, guests, checked, total, paused, onQueue, onGuests, onSkip, onDone, onPause, onApprove }: {
  queue?: QueuePerson[]; guests?: GuestPerson[]; checked: number; total: number; paused: boolean
  onQueue: () => void; onGuests: () => void; onSkip?: () => void; onDone?: () => void; onPause?: () => void; onApprove?: (id: string) => void
}) {
  const wide = useWindowDimensions().width >= 1100
  return <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
    {queue && <Card style={{ flex: 1.55, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: p.ink, fontFamily: serif, fontSize: 23 }}>Gift procession</Text>
        <Label style={{ color: p.teal, fontSize: 11, letterSpacing: 1 }}>{paused ? '● PAUSED' : '● LIVE'}</Label>
      </View>
      <Label>The order of celebration, as it happens.</Label>
      <Label style={{ fontSize: 11, letterSpacing: 1.2 }}>NEXT IN LINE  ·  {queue.length} GROUPS</Label>
      {queue.slice(0, 3).map((r, i) => <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 9, borderRadius: 8, backgroundColor: i === 0 ? p.soft : 'transparent' }}>
        <Label style={{ fontSize: 12 }}>{String(i + 1).padStart(2, '0')}</Label><Avatar name={r.name} index={i} />
        <View style={{ flex: 1, gap: 2 }}><Text style={s.fieldLabel}>{r.name}</Text><Label style={{ fontSize: 12 }}>{r.people} people · {r.song || 'Song to be confirmed'}</Label></View>
        {i === 0 ? <Label style={{ color: p.teal, fontSize: 10 }}>UP NEXT</Label> : !r.song_approved && onApprove ?
          <Button kind="plain" onPress={() => onApprove(r.id)}>Approve</Button> : null}
      </View>)}
      {!queue.length && <Label>No groups in the queue.</Label>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
        <Button kind="plain" onPress={onQueue}>View full queue</Button>
        {onSkip && <Button kind="secondary" disabled={!queue.length} onPress={onSkip}>Skip</Button>}
        {onPause && <Button kind="secondary" onPress={onPause}>{paused ? 'Resume' : 'Pause'}</Button>}
        {onDone && <Button disabled={!queue.length} onPress={onDone}>Mark done</Button>}
      </View>
    </Card>}
    {guests && <Card style={{ flex: 1, gap: 12 }}>
      <Text style={{ color: p.ink, fontFamily: serif, fontSize: 23 }}>Guest arrivals</Text>
      <Label>See who has arrived and who is expected.</Label>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: p.soft, padding: 10, borderRadius: 8 }}>
        <Text style={{ fontFamily: serif, fontSize: 29, color: p.teal }}>{checked}</Text>
        <Text style={s.fieldLabel}>of {total} guests are here</Text><Icon name="checkmark-circle-outline" color={p.teal} />
      </View>
      <Label style={{ fontSize: 11, letterSpacing: 1.2 }}>RECENT ARRIVALS</Label>
      {guests.slice(0, 3).map((g, i) => <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 5 }}>
        <Avatar name={g.name} index={i} /><View style={{ flex: 1 }}><Text style={s.fieldLabel}>{g.name}</Text><Label style={{ fontSize: 12 }}>{g.table_number ? 'Table ' + g.table_number : 'Guest'}</Label></View>
        <Label style={{ color: g.status === 'attended' ? p.teal : p.muted, fontSize: 12 }}>{g.status === 'attended' ? '✓ Arrived' : 'Expected'}</Label>
      </View>)}
      {!guests.length && <Label>No guests yet.</Label>}
      <Button kind="plain" onPress={onGuests}>View guest list</Button>
    </Card>}
  </View>
}
