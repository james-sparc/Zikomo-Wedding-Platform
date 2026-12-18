import React from 'react'
import { Platform, Text, View } from 'react-native'
import { randomUUID } from 'expo-crypto'
import AsyncStorage from '@react-native-async-storage/async-storage'

export async function captureError(error: unknown) {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN
  if (!dsn || (await AsyncStorage.getItem('zikomo:telemetry-consent')) !== 'true') return
  try {
    const url = new URL(dsn),
      project = url.pathname.split('/').filter(Boolean).pop()
    if (!project) return
    const eventId = randomUUID().replace(/-/g, '')
    const endpoint = url.origin + '/api/' + project + '/envelope/'
    const header = { event_id: eventId, dsn, sent_at: new Date().toISOString() }
    const item = { type: 'event' }
    const event = {
      event_id: eventId,
      timestamp: new Date().toISOString(),
      platform: 'javascript',
      level: 'error',
      message: error instanceof Error ? error.name : 'Application error',
      tags: { platform: Platform.OS, release: '0.1.0' },
    }
    await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': 'Sentry sentry_version=7,sentry_client=zikomo/0.1,sentry_key=' + url.username,
      },
      body: [JSON.stringify(header), JSON.stringify(item), JSON.stringify(event), ''].join('\n'),
    })
  } catch {
    /* Telemetry must never interrupt the app. */
  }
}
export async function track(event: string) {
  const endpoint = process.env.EXPO_PUBLIC_ANALYTICS_URL
  if (!endpoint || (await AsyncStorage.getItem('zikomo:telemetry-consent')) !== 'true') return
  try {
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, platform: Platform.OS, version: '0.1.0' }),
    })
  } catch {}
}
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    void captureError(error)
  }
  render() {
    return this.state.failed ? (
      <View style={{ padding: 24 }}>
        <Text>Something went wrong. Restart the app to try again.</Text>
      </View>
    ) : (
      this.props.children
    )
  }
}
