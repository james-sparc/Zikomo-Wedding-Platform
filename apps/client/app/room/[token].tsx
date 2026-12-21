import { useLocalSearchParams, useRouter } from 'expo-router'
import { ScrollView } from 'react-native'
import { RoomEntry, roomToken } from '../../src/EventFeatures'
import { Button, palette } from '../../src/ui'

export default function Room() {
  const { token } = useLocalSearchParams<{ token: string }>()
  const router = useRouter()
  return (
    <ScrollView style={{ backgroundColor: palette.paper }} contentContainerStyle={{ padding: 24, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
      <RoomEntry token={roomToken(token ?? '')} />
      <Button kind="secondary" onPress={() => router.replace('/')}>Home</Button>
    </ScrollView>
  )
}
