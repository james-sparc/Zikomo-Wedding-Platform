import React, { useState } from 'react'
import { Platform, Text, View } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import * as Linking from 'expo-linking'
import { db, errorMessage } from './api'
import { Button, Form, Label, Sheet, s, type Field } from './ui'
import { Captcha } from './Captcha'
import { isTauri, openTauriAuth } from './tauri'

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
export function AuthSheet({ onClose, t }: { onClose: () => void; t: (s: string) => string }) {
  const [mode, setMode] = useState<'Sign in' | 'Sign up' | 'Phone' | 'Reset password' | 'Verify code'>(
    'Sign in',
  )
  const [phone, setPhone] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [oauthConsent, setOauthConsent] = useState(false)
  const [captcha, setCaptcha] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const needsCaptcha = !!process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY
  const redirect =
    isTauri() ? 'zikomo://auth/callback' :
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
            { key: 'email', label: 'Email', type: 'email', required: true },
            ...(mode === 'Reset password'
              ? []
              : [{ key: 'password', label: 'Password', type: 'password', required: true } as Field]),
            ...(mode === 'Sign up'
              ? [
                  { key: 'name', label: 'Name', required: true } as Field,
                  { key: 'consent', label: 'Consent', type: 'toggle', required: true } as Field,
                ]
              : []),
          ]
  async function submit(v: Record<string, any>) {
    setError('')
    setNotice('')
    if (needsCaptcha && mode !== 'Verify code' && !captchaToken)
      throw new Error('Complete human verification first')
    if ((mode === 'Sign up' || mode === 'Phone') && !v.consent) throw new Error('Consent is required')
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
      setNotice('Check your email to confirm your account')
    else onClose()
  }
  async function oauth(provider: 'google' | 'apple') {
    setError('')
    if (!oauthConsent) {
      setError('Consent is required')
      return
    }
    try {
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
  return (
    <Sheet title={t(mode)} onClose={onClose}>
      {needsCaptcha && mode !== 'Verify code' && (
        <Button kind="secondary" onPress={() => setCaptcha(true)}>
          {captchaToken ? 'Verified' : 'Verify you are human'}
        </Button>
      )}
      <Form
        key={mode}
        fields={fields}
        submit={submit}
        button={mode === 'Phone' ? 'Send code' : mode === 'Verify code' ? 'Verify code' : mode}
        translate={t}
      />
      {!!notice && <Label>{notice}</Label>}
      {!!error && <Text style={s.error}>{error}</Text>}
      <View style={s.wrap}>
        {(['Sign in', 'Sign up', 'Phone', 'Reset password'] as const)
          .filter((x) => x !== mode)
          .map((x) => (
            <Button
              key={x}
              kind="secondary"
              onPress={() => {
                setMode(x)
                setNotice('')
              }}
            >
              {t(x)}
            </Button>
          ))}
      </View>
      <Button kind={oauthConsent ? 'primary' : 'secondary'} onPress={() => setOauthConsent((v) => !v)}>
        {t('Consent')} · {oauthConsent ? '✓' : '○'}
      </Button>
      <Button kind="secondary" onPress={() => oauth('google')}>
        Google
      </Button>
      <Button kind="secondary" onPress={() => oauth('apple')}>
        Apple
      </Button>
      {captcha && <Captcha onToken={setCaptchaToken} onClose={() => setCaptcha(false)} />}
    </Sheet>
  )
}
