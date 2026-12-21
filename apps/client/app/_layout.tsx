import { Stack, useRouter } from 'expo-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold'
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular'
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold'
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold'
import { StatusBar } from 'expo-status-bar'
import { ErrorBoundary } from '../src/telemetry'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, View } from 'react-native'
import { loadConnection } from '../src/api'
import { isTauri, listenForTauriLinks } from '../src/tauri'
import { palette } from '../src/ui'
import { ThemeProvider } from '../src/Theme'

const client = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15000 } } })
export default function Layout() {
  const router = useRouter()
  const [loaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Figtree_400Regular,
    Figtree_600SemiBold,
    Figtree_700Bold,
  })
  const [connectionReady, setConnectionReady] = useState(false)
  useEffect(() => {
    if (!connectionReady || !isTauri()) return
    let active = true
    let stop: (() => void) | undefined
    void listenForTauriLinks(router).then((unlisten) => {
      if (active) stop = unlisten
      else unlisten()
    }).catch(() => {})
    return () => { active = false; stop?.() }
  }, [connectionReady, router])
  useEffect(() => {
    loadConnection()
      .catch(() => {})
      .finally(() => setConnectionReady(true))
  }, [])
  useEffect(() => {
    if (Platform.OS === 'web' && process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  if ((!loaded && !fontError) || !connectionReady)
    return (
      <View style={{ flex: 1, backgroundColor: palette.deep, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={palette.gold} />
      </View>
    )
  return (
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <ThemeProvider><StatusBar style="auto" /><Stack screenOptions={{ headerShown: false }} /></ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
