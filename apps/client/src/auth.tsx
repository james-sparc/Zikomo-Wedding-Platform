import React, { useState } from 'react'
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import * as Linking from 'expo-linking'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { db, errorMessage, setRememberSession } from './api'
import { Button, Form, Icon, Label, Sheet, palette as p, s, type Field } from './ui'
import { Captcha } from './Captcha'
import { isTauri, openTauriAuth } from './tauri'
import { ThemeToggle, useTheme } from './Theme'
import { Brand, PhotoBackground, serif } from './DesignComponents'
import { useRouter } from 'expo-router'

export async function handleAuthUrl(url: string) {
  const parsed = new URL(url)
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''))
  const code = parsed.searchParams.get('code')
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code)
    if (error) throw error
    return
  }
  const access = hash.get('access_token'),
    refresh = hash.get('refresh_token')
  if (access && refresh) {
    const { error } = await db.auth.setSession({ access_token: access, refresh_token: refresh })
    if (error) throw error
  }
  const failure = parsed.searchParams.get('error_description') || hash.get('error_description')
  if (failure) throw new Error(failure)
}
type AuthMode = 'Sign in' | 'Sign up' | 'Phone' | 'Reset password' | 'Verify code'
export function AuthScreen({ register = false, next = '', code = '' }: { register?: boolean; next?: string; code?: string }) {
  useTheme()
  const router = useRouter()
  const wide = useWindowDimensions().width >= 800
  const validCode = /^[A-Z0-9]{8,32}$/i.test(code) ? code : ''
  const done = () => {
    if (next === 'guest' && validCode) router.replace({ pathname: '/guest', params: { code: validCode } })
    else router.replace(next === 'create' ? '/?create=1' : '/dashboard')
  }
  return <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: p.white }}>
    {wide && <PhotoBackground source={require('../assets/wedding-couple.jpg')} strong focus={.66}
      style={{ width: '50%', height: '100%', flexShrink: 0, justifyContent: 'space-between', padding: 42 }}><Brand light />
      <View style={{ gap: 14, paddingBottom: '9%' }}>
        <Text style={{ color: '#e1d4bd', letterSpacing: 1.5, fontFamily: 'Figtree_700Bold', fontSize: 12 }}>A DAY THAT MOVES TOGETHER</Text>
        <Text style={{ color: '#fff', fontFamily: serif, fontSize: 60, lineHeight: 65 }}>Be here for{'\n'}<Text style={{ color: '#e6d5b7', fontStyle: 'italic' }}>the good part.</Text></Text>
        <Text style={{ color: '#f3f0e9', fontSize: 17, lineHeight: 25 }}>One shared space for organisers, guests and the people guiding the day.</Text>
        <Label style={{ color: '#e1d4bd', marginTop: 20 }}>—  Thoughtful plans, present moments.</Label>
      </View>
    </PhotoBackground>}
    <ScrollView style={{ flex: 1, minWidth: 0, backgroundColor: p.white }} contentContainerStyle={{ flexGrow: 1, padding: wide ? 48 : 22, gap: 20 }} keyboardShouldPersistTaps="handled">
      {!wide && <Brand />}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Icon name="arrow-back" size={17} color={p.muted} /><Label>Back to home</Label>
      </Pressable><ThemeToggle /></View>
      <View style={{ flex: 1, justifyContent: 'center', alignSelf: 'center', width: '100%', maxWidth: 420, paddingVertical: 24 }}>
        <AuthContent initialMode={register ? 'Sign up' : 'Sign in'} standalone next={next} returnCode={validCode} onClose={done} t={(s) => s}
          onSwitch={(mode) => router.replace({ pathname: mode === 'Sign up' ? '/register' : '/login', params: next ? { next, ...(validCode ? { code: validCode } : {}) } : {} })} />
      </View>
      <Label style={{ textAlign: 'center', fontSize: 12 }}>Thoughtful plans, present moments.</Label>
    </ScrollView>
  </View>
}
export function AuthSheet({ onClose, t }: { onClose: () => void; t: (s: string) => string }) {
  return <AuthContent onClose={onClose} t={t} />
}
function AuthContent({ onClose, t, initialMode = 'Sign in', standalone = false, onSwitch, next = '', returnCode = '' }: {
  onClose: () => void; t: (s: string) => string; next?: string; returnCode?: string; initialMode?: AuthMode; standalone?: boolean; onSwitch?: (mode: 'Sign in' | 'Sign up') => void
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [remember, setRemember] = useState(false)
  const [phone, setPhone] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [oauthConsent, setOauthConsent] = useState(false)
  const [captcha, setCaptcha] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const needsCaptcha = !!process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY
  const redirect =
    isTauri() ? 'gather://auth/callback' :
      Platform.OS === 'web' ? window.location.origin + '/auth/callback' : Linking.createURL('auth/callback')
  const fields: Field[] =
    mode === 'Verify code'
      ? [{ key: 'code', label: 'Verification code', required: true }]
      : mode === 'Phone'
        ? [
            { key: 'phone', label: 'Phone', required: true, placeholder: '+265…' },
            { key: 'consent', label: 'Consent', type: 'toggle' },
          ]
        : [
            ...(mode === 'Sign up' ? [{ key: 'name', label: 'Your name', placeholder: 'e.g. Ama Mensah', required: true } as Field] : []),
            { key: 'email', label: 'Email address', type: 'email', placeholder: 'you@example.com', required: true },
            ...(mode === 'Reset password'
              ? []
              : [{ key: 'password', label: 'Password', type: 'password', required: true,
                  placeholder: mode === 'Sign up' ? 'At least 8 characters' : 'Enter your password',
                  action: standalone && mode === 'Sign in' ? { label: 'Forgot password?', onPress: () => { setMode('Reset password'); setNotice('') } } : undefined } as Field]),
            ...(mode === 'Sign up'
              ? [
                  { key: 'confirmPassword', label: 'Confirm password', type: 'password', required: true } as Field,
                  { key: 'consent', label: 'I agree to the event terms and the use of my information to coordinate events.', type: 'checkbox', required: true } as Field,
                ]
              : []),
            ...(mode === 'Sign in' && Platform.OS === 'web' ? [{ key: 'remember', label: 'Keep me signed in', type: 'checkbox' } as Field] : []),
          ]
  async function submit(v: Record<string, any>) {
    setError('')
    setNotice('')
    if (needsCaptcha && mode !== 'Verify code' && !captchaToken)
      throw new Error('Complete human verification first')
    if ((mode === 'Sign up' || mode === 'Phone') && !v.consent) throw new Error('Consent is required')
    if (mode === 'Sign up' && v.password.length < 8) throw new Error('Use at least 8 characters for your password')
    if (mode === 'Sign up' && v.password !== v.confirmPassword) throw new Error('Passwords do not match')
    if (mode === 'Sign in') { setRemember(!!v.remember); await setRememberSession(!!v.remember) }
    const token = captchaToken || undefined
    setCaptchaToken('')
    const response =
      mode === 'Phone'
        ? await db.auth.signInWithOtp({
            phone: v.phone,
            options: { data: { consent: true }, captchaToken: token },
          })
        : mode === 'Verify code'
          ? await db.auth.verifyOtp({ phone, token: v.code, type: 'sms' })
          : mode === 'Reset password'
            ? await db.auth.resetPasswordForEmail(v.email, { redirectTo: redirect, captchaToken: token })
            : mode === 'Sign up'
              ? await db.auth.signUp({
                  email: v.email,
                  password: v.password,
                  options: {
                    data: { name: v.name, consent: true },
                    emailRedirectTo: redirect,
                    captchaToken: token,
                  },
                })
              : await db.auth.signInWithPassword({
                  email: v.email,
                  password: v.password,
                  options: { captchaToken: token },
                })
    if (response.error) throw response.error
    if (mode === 'Phone') {
      setPhone(v.phone)
      setMode('Verify code')
      setNotice('Code sent')
    } else if (mode === 'Reset password') setNotice('Check your email for a reset link')
    else if (mode === 'Sign up' && response.data && 'session' in response.data && !response.data.session)
      { if (next === 'create') await AsyncStorage.setItem('zikomo:after-auth', 'create')
      if (next === 'guest' && returnCode) await AsyncStorage.setItem('zikomo:after-auth', 'guest:' + returnCode); setNotice('Check your email to confirm your account') }
    else onClose()
  }
  async function oauth(provider: 'google' | 'apple') {
    setError('')
    if (mode === 'Sign up' && !oauthConsent) {
      setError('Consent is required')
      return
    }
    try {
      await setRememberSession(remember)
      if (next === 'create') await AsyncStorage.setItem('zikomo:after-auth', 'create')
      if (next === 'guest' && returnCode) await AsyncStorage.setItem('zikomo:after-auth', 'guest:' + returnCode)
      const { data, error } = await db.auth.signInWithOAuth({
        provider,
        options: { redirectTo: redirect, skipBrowserRedirect: isTauri() || Platform.OS !== 'web' },
      })
      if (error) throw error
      if (isTauri() && data.url) {
        await openTauriAuth(data.url)
        onClose()
        return
      }
      if (Platform.OS !== 'web' && data.url) {
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirect)
        if (result.type === 'success') {
          await handleAuthUrl(result.url)
          onClose()
        }
      }
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  const content = <>
      {standalone && <View style={{ gap: 8, marginBottom: 16 }}>
        <Label style={{ color: p.teal, letterSpacing: 1.4, fontFamily: 'Figtree_700Bold', fontSize: 12 }}>
          {mode === 'Sign up' ? 'YOUR CELEBRATION STARTS HERE' : mode === 'Sign in' ? 'WELCOME BACK' : 'ACCOUNT ACCESS'}
        </Label>
        <Text style={{ color: p.ink, fontFamily: serif, fontSize: 40 }}>{mode === 'Sign up' ? 'Create your space' : mode === 'Sign in' ? 'Good to see you again.' : t(mode)}</Text>
        <Label>{mode === 'Sign up' ? 'Set up an event workspace for the people who make it happen.' : 'Sign in to pick up where the planning left off.'}</Label>
      </View>}
      {needsCaptcha && mode !== 'Verify code' && (
        <Button kind="secondary" onPress={() => setCaptcha(true)}>
          {captchaToken ? 'Verified' : 'Verify you are human'}
        </Button>
      )}
      <Form
        key={mode}
        fields={fields}
        initial={mode === 'Sign in' ? { remember } : {}}
        submit={submit}
        button={mode === 'Phone' ? 'Send code' : mode === 'Verify code' ? 'Verify code' : standalone && mode === 'Sign up' ? 'Create workspace' : mode}
        translate={t}
      />
      {!!notice && <Label>{notice}</Label>}
      {!!error && <Text style={s.error}>{error}</Text>}
      {standalone && mode === 'Sign in' && <Label style={{ textAlign: 'center', marginTop: 10 }}>Or continue with</Label>}
      <View style={s.wrap}>
        {(!standalone ? ['Sign in', 'Sign up', 'Phone', 'Reset password'] as const : mode === 'Sign in' ? ['Phone'] as const : [] as const)
          .filter((x) => x !== mode)
          .map((x) => (
            <Button
              key={x}
              kind={standalone ? "plain" : "secondary"}
              onPress={() => {
                setMode(x)
                setNotice('')
              }}
            >
              {t(x)}
            </Button>
          ))}
      </View>
      {!standalone && <Button kind={oauthConsent ? 'primary' : 'secondary'} onPress={() => setOauthConsent((v) => !v)}>
        {t('Consent')} · {oauthConsent ? '✓' : '○'}
      </Button>}
      {(mode === 'Sign in' || (!standalone && mode === 'Sign up')) && <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Button kind="secondary" onPress={() => oauth('google')}>Google</Button></View>
        <View style={{ flex: 1 }}><Button kind="secondary" onPress={() => oauth('apple')}>Apple</Button></View>
      </View>}
      {captcha && <Captcha onToken={setCaptchaToken} onClose={() => setCaptcha(false)} />}
      {standalone && <View style={{ alignItems: 'center', gap: 4, marginTop: 14 }}>
        <Label>{mode === 'Sign up' ? 'Already have a workspace?' : 'New to Gather?'}</Label>
        <Button kind="plain" onPress={() => {
          const nextMode = mode === 'Sign up' ? 'Sign in' : 'Sign up'
          if (onSwitch) onSwitch(nextMode)
          else setMode(nextMode)
        }}>{mode === 'Sign up' ? 'Sign in' : 'Create an account'}</Button>
      </View>}
    </>
  return standalone ? <View style={{ gap: 12 }}>{content}</View> : <Sheet title={t(mode)} onClose={onClose}>{content}</Sheet>
}
