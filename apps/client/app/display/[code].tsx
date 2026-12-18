import { useEffect, useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { Text, View } from 'react-native'
import { rpc, errorMessage } from '../../src/api'
import { palette } from '../../src/ui'

export default function Display() {
  const { code } = useLocalSearchParams<{ code: string }>()
  const [data, setData] = useState<{ names: string; current: string | null; paused: boolean } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    const refresh = () =>
      rpc<typeof data>('projector', { c: code })
        .then((v) => {
          if (live) {
            setData(v)
            setError(v ? '' : 'Wedding unavailable')
          }
        })
        .catch((e) => {
          if (live) setError(errorMessage(e))
        })
    void refresh()
    const timer = setInterval(() => void refresh(), 1500)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [code])
  return (
    <View
      style={{
        flex: 1,
        minHeight: '100%',
        backgroundColor: palette.deep,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        gap: 22,
      }}
    >
      <Text style={{ color: palette.gold, fontFamily: 'Figtree_700Bold', fontSize: 18, letterSpacing: 4 }}>
        {data?.names?.toUpperCase()}
      </Text>
      <Text style={{ color: palette.gold, fontSize: 20, letterSpacing: 3 }}>
        {data?.paused ? 'PROCESSION PAUSED' : 'NOW CALLING'}
      </Text>
      <Text
        accessibilityLiveRegion="polite"
        style={{
          color: palette.white,
          fontFamily: 'Fraunces_600SemiBold',
          fontSize: 64,
          textAlign: 'center',
        }}
      >
        {error || data?.current || '—'}
      </Text>
    </View>
  )
}
