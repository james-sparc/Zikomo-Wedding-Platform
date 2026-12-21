import React, { createContext, useContext, useEffect, useState } from 'react'
import { Pressable, useColorScheme } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Icon, palette, setPalette } from './ui'

type Mode = 'light' | 'dark'
const ThemeContext = createContext<{ mode: Mode; toggle: () => void }>({ mode: 'light', toggle: () => {} })
export const useTheme = () => useContext(ThemeContext)
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme()
  const [preference, setPreference] = useState<Mode | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    AsyncStorage.getItem('zikomo:theme').then((v) => {
      if (v === 'light' || v === 'dark') setPreference(v)
    }).catch(() => {}).finally(() => setReady(true))
  }, [])
  const mode = preference ?? (system === 'dark' ? 'dark' : 'light')
  setPalette(mode)
  const toggle = () => {
    const next = mode === 'dark' ? 'light' : 'dark'
    setPreference(next)
    void AsyncStorage.setItem('zikomo:theme', next).catch(() => {})
  }
  return ready ? <ThemeContext.Provider value={{ mode, toggle }}>{children}</ThemeContext.Provider> : null
}
export function ThemeToggle() {
  const { mode, toggle } = useTheme()
  return <Pressable accessibilityRole="button" accessibilityLabel={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
    onPress={toggle} style={{ width: 42, height: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.line, backgroundColor: palette.white }}>
    <Icon name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'} color={palette.ink} size={19} />
  </Pressable>
}
