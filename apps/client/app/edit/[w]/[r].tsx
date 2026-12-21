import { useEffect, useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Linking from 'expo-linking'
import { Platform, View } from 'react-native'
import type { Registration, Wedding } from '@zikomo/domain'
import { errorMessage, rpc } from '../../../src/api'
import { RegisterSheet } from '../../../src/flows'
import { Button, Label, palette } from '../../../src/ui'

export default function EditRegistration() {
  const { w, r } = useLocalSearchParams<{ w: string; r: string }>()
  const router = useRouter()
  const [data, setData] = useState<{ w: Wedding; r: Registration; token: string; code: string } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    async function load() {
      const url = Platform.OS === 'web' ? window.location.href : await Linking.getInitialURL()
      const params = new URLSearchParams(url?.split('#')[1] || '')
      const token = params.get('token') || '',
        code = params.get('code') || ''
      if (!token) throw new Error('This edit link is incomplete')
      const [registration, view] = await Promise.all([
        rpc<Registration>('registration_receipt', { w, r, t: token }),
        rpc<{ wedding: Wedding }>('wedding_view', { w, c: code }),
      ])
      if (live) setData({ w: view.wedding, r: registration, token, code })
    }
    load().catch((e) => {
      if (live) setError(errorMessage(e))
    })
    return () => {
      live = false
    }
  }, [w, r])
  return (
    <View style={{ flex: 1, backgroundColor: palette.paper, padding: 24, gap: 12 }}>
      <Label>{error || 'Opening registration'}</Label>
      {data ? (
        <RegisterSheet
          w={data.w}
          code={data.code}
          existing={data.r}
          existingToken={data.token}
          t={(x) => x}
          onClose={() => router.replace('/')}
        />
      ) : (
        <Button kind="secondary" onPress={() => router.replace('/')}>
          Home
        </Button>
      )}
    </View>
  )
}
