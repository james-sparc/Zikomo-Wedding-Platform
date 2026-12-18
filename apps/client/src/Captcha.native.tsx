import React from 'react'
import { WebView } from 'react-native-webview'
import { View } from 'react-native'
import { Button, Label } from './ui'

export function Captcha({ onToken, onClose }: { onToken: (v: string) => void; onClose: () => void }) {
  const base = process.env.EXPO_PUBLIC_WEB_URL
  return (
    <View style={{ gap: 8 }}>
      <Label>Verify you are human</Label>
      {base?.startsWith('https://') ? (
        <WebView
          source={{ uri: base.replace(/\/$/, '') + '/captcha' }}
          style={{ height: 180 }}
          originWhitelist={[new URL(base).origin]}
          onMessage={(event) => {
            try {
              const v = JSON.parse(event.nativeEvent.data)
              if (v.type === 'zikomo-captcha' && typeof v.token === 'string') {
                onToken(v.token)
                onClose()
              }
            } catch {}
          }}
        />
      ) : (
        <Label>Configure the secure web URL to use human verification.</Label>
      )}
      <Button kind="secondary" onPress={onClose}>
        Cancel
      </Button>
    </View>
  )
}
