import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Linking from 'expo-linking'
import { Platform, View } from 'react-native'
import { handleAuthUrl } from '../../src/auth'
import { db, errorMessage } from '../../src/api'
import { Button, Form, Label } from '../../src/ui'

export default function Callback() {
  const router = useRouter()
  const { recovery: alreadyRecovered } = useLocalSearchParams<{ recovery?: string }>()
  const [message, setMessage] = useState('Completing sign in…')
  const [recovery, setRecovery] = useState(false)
  useEffect(() => {
    const run = async () => {
      if (alreadyRecovered === '1') { setRecovery(true); return }
      const url = Platform.OS === 'web' ? window.location.href : await Linking.getInitialURL()
      if (!url) return
      await handleAuthUrl(url)
      if (url.includes('type=recovery')) setRecovery(true)
      else {
        const next = await AsyncStorage.getItem('zikomo:after-auth')
        await AsyncStorage.removeItem('zikomo:after-auth')
        if (next?.startsWith('guest:') && /^[A-Z0-9]{8,32}$/i.test(next.slice(6)))
          router.replace({ pathname: '/guest', params: { code: next.slice(6) } })
        else router.replace(next === 'create' ? '/?create=1' : '/')
      }
    }
    run().catch((e) => setMessage(errorMessage(e)))
  }, [])
  return (
    <View style={{ padding: 28, gap: 16 }}>
      {recovery ? (
        <Form
          fields={[{ key: 'password', label: 'Password', type: 'password', required: true }]}
          submit={async (v) => {
            const { error } = await db.auth.updateUser({ password: v.password })
            if (error) throw error
            router.replace('/')
          }}
        />
      ) : (
        <>
          <Label>{message}</Label>
          <Button onPress={() => router.replace('/')}>Home</Button>
        </>
      )}
    </View>
  )
}
