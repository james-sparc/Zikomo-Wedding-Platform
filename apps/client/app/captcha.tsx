import { useEffect } from 'react'
import { Platform, View } from 'react-native'
import { Label } from '../src/ui'

export default function CaptchaPage() {
  useEffect(() => {
    if (Platform.OS !== 'web') return
    const key = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY
    if (!key) return
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => {
      const turnstile = (window as any).turnstile
      turnstile.render('#zikomo-challenge', {
        sitekey: key,
        callback: (token: string) => {
          const message = { type: 'zikomo-captcha', token }
          if ((window as any).ReactNativeWebView)
            (window as any).ReactNativeWebView.postMessage(JSON.stringify(message))
          else window.parent.postMessage(message, window.location.origin)
        },
      })
    }
    document.head.appendChild(script)
    return () => {
      script.remove()
    }
  }, [])
  if (Platform.OS !== 'web')
    return (
      <View>
        <Label>Open verification in the app.</Label>
      </View>
    )
  return <div id="zikomo-challenge" style={{ padding: 8 }} />
}
