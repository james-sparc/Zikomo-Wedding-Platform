import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { Button, Card, Empty, Label, Sheet, Title, palette, setPalette } from '../src/ui'

export default function Design() {
  const [dark, setDark] = useState(false)
  const [example, setExample] = useState(false)
  setPalette(dark ? 'dark' : 'light')
  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={{ padding: 24, gap: 16, maxWidth: 900, width: '100%', alignSelf: 'center' }}
    >
      <Title>Zikomo component library</Title>
      <Button kind="secondary" onPress={() => setDark(!dark)}>
        Switch theme
      </Button>
      <Card>
        <Title>Typography</Title>
        <Label>Figtree for interface text · Fraunces for headings</Label>
      </Card>
      <Card>
        <Title>Controls</Title>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button onPress={() => setExample(true)}>Primary</Button>
          <Button kind="secondary" onPress={() => setExample(true)}>
            Secondary
          </Button>
          <Button kind="danger" onPress={() => setExample(true)}>
            Confirm
          </Button>
        </View>
      </Card>
      <Card>
        <Title>Empty state</Title>
        <Empty text="No items yet" />
      </Card>
      <Card>
        <Title>Live state</Title>
        <Label style={{ color: palette.rose }}>● NOW CALLING</Label>
        <Title>Guest name</Title>
      </Card>
      <Card>
        <Title>Connection state</Title>
        <Label>Offline · 2 actions waiting to sync</Label>
      </Card>
      {example && (
        <Sheet title="Form sheet" onClose={() => setExample(false)}>
          <Label>Keyboard and screen reader friendly dialog.</Label>
          <Button onPress={() => setExample(false)}>Close</Button>
        </Sheet>
      )}
    </ScrollView>
  )
}
