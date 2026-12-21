import React from 'react'
import { ScrollView, Text, View, useWindowDimensions } from 'react-native'
import { Button, Card, Icon, Label, Title, palette as p, type IconName } from './ui'
import { DesignArtwork } from './DesignArtwork'

export function PublicLanding({ onCreate, onSignIn, onJoin, onScan, onDiscover }: {
  onCreate: () => void; onSignIn: () => void; onJoin: () => void; onScan: () => void; onDiscover: () => void
}) {
  const wide = useWindowDimensions().width >= 850
  const features: { icon: IconName; title: string; text: string }[] = [
    { icon: 'calendar-outline', title: 'Plan your programme', text: 'Keep schedules, tasks and team responsibilities together.' },
    { icon: 'people-outline', title: 'Bring people together', text: 'Share invitations, manage registrations and track arrivals.' },
    { icon: 'qr-code-outline', title: 'Check in with QR', text: 'Give guests and staff a simple way to record room attendance.' },
  ]
  return (
    <ScrollView style={{ flex: 1, backgroundColor: p.paper }} contentContainerStyle={{ alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1320 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: wide ? 28 : 16, borderBottomWidth: 1, borderColor: p.line, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ backgroundColor: p.teal, borderRadius: 9, padding: 8 }}><Icon name="calendar-outline" color="white" /></View>
            <Text style={{ fontFamily: 'Fraunces_600SemiBold', color: p.ink, fontSize: 27 }}>Zikomo<Text style={{ color: p.gold }}>.</Text></Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {wide && <Button kind="plain" onPress={onDiscover}>Discover</Button>}
            <Button kind="secondary" onPress={onSignIn}>Sign in</Button>
            {wide && <Button onPress={onCreate}>Create event</Button>}
          </View>
        </View>
        <View style={{ padding: wide ? 48 : 20, gap: wide ? 42 : 24 }}>
          <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: wide ? 42 : 22 }}>
            <View style={{ flex: wide ? 1 : undefined, gap: 15 }}>
              <Label style={{ color: p.teal, fontFamily: 'Figtree_700Bold', letterSpacing: 1.6 }}>EVENT MANAGEMENT</Label>
              <Text style={{ color: p.ink, fontFamily: 'Fraunces_600SemiBold', fontSize: wide ? 58 : 38, lineHeight: wide ? 65 : 44 }}>
                Every event, in one place.
              </Text>
              <Label style={{ fontSize: 18, lineHeight: 27 }}>Plan weddings, conferences, meetings and celebrations with a shared programme, guest list and check-in tools.</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Button icon="add" onPress={onCreate}>Create event</Button>
                <Button kind="secondary" icon="qr-code-outline" onPress={onJoin}>Join by code</Button>
                <Button kind="plain" icon="scan-outline" onPress={onScan}>Scan QR</Button>
              </View>
            </View>
            <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', height: wide ? 410 : 220, overflow: 'hidden', borderRadius: 16, backgroundColor: p.deep }}>
              <DesignArtwork />
            </View>
          </View>
          <View style={{ gap: 14 }}>
            <Title>Tools for every gathering</Title>
            <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
              {features.map((f, i) => <Card key={f.title} style={{ flex: wide ? 1 : undefined }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ backgroundColor: p.soft, borderRadius: 9, padding: 9 }}><Icon name={f.icon} color={p.teal} /></View>
                  <Label style={{ color: p.gold }}>0{i + 1}</Label>
                </View>
                <Title>{f.title}</Title><Label>{f.text}</Label>
              </Card>)}
            </View>
          </View>
          {!wide && <Button kind="secondary" onPress={onDiscover}>Discover</Button>}
        </View>
      </View>
    </ScrollView>
  )
}
