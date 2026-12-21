import React, { useRef, useState } from 'react'
import { ScrollView, Text, View, useWindowDimensions } from 'react-native'
import { Button, Icon, Label, palette as p, type IconName } from './ui'
import { ThemeToggle } from './Theme'
import { Brand, PhotoBackground, serif } from './DesignComponents'

export function PublicLanding({ onCreate, onSignIn, onJoin, onScan, onDiscover, onExplore, onConnect, onGuest }: {
  onCreate: () => void; onSignIn: () => void; onJoin: () => void; onScan: () => void; onDiscover: () => void; onExplore: () => void; onConnect?: () => void; onGuest: () => void
}) {
  const wide = useWindowDimensions().width >= 850
  const scroll = useRef<ScrollView>(null)
  const [sectionY, setSectionY] = useState(0)
  const features: { icon: IconName; title: string; text: string }[] = [
    { icon: 'list-outline', title: 'Keep the day in rhythm', text: 'Build a clear programme, assign roles and see what is coming next.' },
    { icon: 'people-outline', title: 'Bring everyone into the plan', text: 'Share one simple guest experience for invitations, registration and arrival.' },
    { icon: 'qr-code-outline', title: 'Make every arrival personal', text: 'Check guests in with a QR code and keep attendance up to date.' },
  ]
  const heading = { fontFamily: serif, color: p.ink, fontWeight: '400' as const }
  return <ScrollView ref={scroll} style={{ flex: 1, backgroundColor: p.paper }} contentContainerStyle={{ alignItems: 'center' }}>
    <View style={{ width: '100%', maxWidth: 1320, paddingHorizontal: wide ? '5%' : 20 }}>
      <View style={{ minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: p.line, gap: 10 }}>
        <Brand />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {wide && <><Button kind="plain" onPress={() => scroll.current?.scrollTo({ y: sectionY, animated: true })}>How it works</Button>
            <Button kind="plain" onPress={onGuest}>Guest experience</Button></>}
          <ThemeToggle /><Button kind="plain" onPress={onSignIn}>Sign in</Button>
          {wide && <Button onPress={onCreate}>Create your event  →</Button>}
        </View>
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: wide ? 56 : 24, paddingVertical: wide ? 54 : 26 }}>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View style={{ width: 20, height: 1, backgroundColor: p.gold }} />
            <Label style={{ fontSize: 12, letterSpacing: 1.3, fontFamily: 'Figtree_700Bold', color: p.teal }}>A CALMER WAY TO RUN YOUR EVENT</Label>
          </View>
          <Text style={{ ...heading, fontSize: wide ? 70 : 43, lineHeight: wide ? 73 : 47, letterSpacing: -2 }}>
            Every entrance.{'\n'}Every moment.{'\n'}<Text style={{ color: '#54745d', fontStyle: 'italic' }}>In step.</Text>
          </Text>
          <Label style={{ fontSize: 17, lineHeight: 26, maxWidth: 475 }}>Gather brings organisers, guests and teams into one thoughtful event plan, so you can stay present for the moments that matter.</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <Button onPress={onCreate}>Start planning  →</Button>
            <Button kind="plain" onPress={onExplore}>Explore the dashboard</Button>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <View style={{ borderWidth: 1, borderColor: p.line, borderRadius: 18, padding: 7 }}><Icon name="checkmark" color={p.teal} size={16} /></View>
            <View><Label style={{ fontSize: 13 }}>Made for organisers, hosts and event teams</Label>
              <Text style={{ color: p.ink, fontFamily: 'Figtree_600SemiBold', fontSize: 13 }}>One shared plan. More present moments.</Text></View>
          </View>
        </View>
        <PhotoBackground source={require('../assets/wedding-couple.jpg')} focus={.60}
          style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', height: wide ? 490 : 260, overflow: 'hidden', borderRadius: 15, justifyContent: 'space-between', padding: 22 }}>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#d3b990' }} />
            <Text style={{ color: '#fff', fontFamily: 'Figtree_700Bold', fontSize: 11, letterSpacing: 1.2 }}>THE DAY, IN GOOD HANDS</Text>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={{ color: '#dbc9a8', fontSize: 11, letterSpacing: 1.3, fontFamily: 'Figtree_700Bold' }}>ONE SHARED EVENT PLAN</Text>
            <Text style={{ fontFamily: serif, color: '#fff', fontSize: wide ? 33 : 25 }}>All together, right on time.</Text>
            <Text style={{ color: '#f1eee7', fontSize: 14 }}>One clear cue at a time, from first entrance to last dance.</Text>
          </View>
        </PhotoBackground>
      </View>
      <View onLayout={(e) => setSectionY(e.nativeEvent.layout.y)} style={{ paddingVertical: 34, borderTopWidth: 1, borderColor: p.line, gap: 20 }}>
        <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-end' : 'flex-start', justifyContent: 'space-between', gap: 14 }}>
          <View style={{ gap: 8 }}><Label style={{ fontSize: 12, letterSpacing: 1.4, color: p.teal }}>THE GATHER WAY</Label>
            <Text style={{ ...heading, fontSize: wide ? 42 : 32 }}>Less coordinating. <Text style={{ color: '#54745d', fontStyle: 'italic' }}>More celebrating.</Text></Text></View>
          <Label style={{ maxWidth: 360 }}>Good planning keeps the details connected, so everyone knows where to be and what happens next.</Label>
        </View>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
          {features.map((f, i) => <View key={f.title} style={{ flex: wide ? 1 : undefined, backgroundColor: p.white, borderWidth: 1, borderColor: p.line, borderRadius: 12, padding: 20, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ backgroundColor: p.soft, borderRadius: 8, padding: 8 }}><Icon name={f.icon} color={p.teal} /></View>
              <Label style={{ color: p.gold }}>0{i + 1}</Label>
            </View>
            <Text style={{ ...heading, fontSize: 22 }}>{f.title}</Text><Label>{f.text}</Label>
          </View>)}
        </View>
      </View>
      <View style={{ paddingVertical: 26, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button kind="secondary" onPress={onGuest}>Guest experience</Button><Button kind="plain" onPress={onJoin}>Join by code</Button><Button kind="plain" onPress={onScan}>Scan QR</Button>
        <Button kind="plain" onPress={onDiscover}>Discover</Button>
        {onConnect && <Button kind="plain" onPress={onConnect}>Connect database</Button>}
      </View>
      <View style={{ paddingVertical: 20, borderTopWidth: 1, borderColor: p.line }}><Brand /></View>
    </View>
  </ScrollView>
}
