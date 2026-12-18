import React, { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { Button, Label } from './ui'

export function Captcha({ onToken, onClose }: { onToken: (v: string) => void; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data?.type === 'zikomo-captcha' && typeof event.data.token === 'string') {
        onToken(event.data.token)
        onClose()
      }
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [onToken, onClose])
  return (
    <View style={{ gap: 8 }}>
      <Label>Verify you are human</Label>
      <iframe
        ref={frame}
        title="Human verification"
        src="/captcha"
        style={{ border: 0, width: '100%', height: 150 }}
      />
      <Button kind="secondary" onPress={onClose}>
        Cancel
      </Button>
    </View>
  )
}
