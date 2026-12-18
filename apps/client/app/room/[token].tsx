import { useLocalSearchParams, useRouter } from 'expo-router'
import { ScrollView } from 'react-native'
import { RoomEntry, roomToken } from '../../src/EventFeatures'
import { Button } from '../../src/ui'

export default function Room() {
  const { token } = useLocalSearchParams<{ token: string }>()
  const router = useRouter()
  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
      <RoomEntry token={roomToken(token ?? '')} />
      <Button kind="secondary" onPress={() => router.replace('/')}>Home</Button>
    </ScrollView>
  )
}
