import React, { createContext, useContext, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Platform,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { errorMessage } from './api'

export const palette = {
  ink: '#272d29',
  deep: '#263e33',
  teal: '#31594b',
  gold: '#a9885d',
  rose: '#b7473e',
  paper: '#f7f7f4',
  white: '#ffffff',
  muted: '#626b62',
  line: '#e4e7e1',
  soft: '#e8eee8',
  danger: '#b7473e',
}
export const LanguageContext = createContext<(text: string) => string>((x) => x)
function useText() {
  const t = useContext(LanguageContext)
  return (child: ReactNode) => (typeof child === 'string' ? t(child) : child)
}
const lightPalette = { ...palette }
const darkPalette = {
  ink: '#edf1eb',
  deep: '#203329',
  teal: '#527b64',
  gold: '#c7a77a',
  rose: '#d36b60',
  paper: '#1b2520',
  white: '#26332b',
  muted: '#b4c0b4',
  line: '#39493d',
  soft: '#33473a',
  danger: '#b7473e',
}
let dark = false
export function setPalette(mode: 'light' | 'dark') {
  dark = mode === 'dark'
  Object.assign(palette, dark ? darkPalette : lightPalette)
}
export type IconName = React.ComponentProps<typeof Ionicons>['name']
export function Icon({
  name,
  size = 20,
  color = palette.ink,
}: {
  name: IconName
  size?: number
  color?: string
}) {
  return (
    <Ionicons
      name={name}
      size={size}
      color={color}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    />
  )
}
export function Label({ children, style }: { children: ReactNode; style?: any }) {
  const tr = useText()
  return <Text style={[s.label, style]}>{tr(children)}</Text>
}
export function Title({ children }: { children: ReactNode }) {
  const tr = useText()
  return <Text style={s.title}>{tr(children)}</Text>
}
export function Button({
  children,
  onPress,
  kind = 'primary',
  icon,
  label,
  disabled = false,
}: {
  children: ReactNode
  onPress: () => void
  kind?: 'primary' | 'secondary' | 'danger' | 'plain'
  icon?: IconName
  label?: string
  disabled?: boolean
}) {
  const color = kind === 'primary' || kind === 'danger' ? '#fff' : palette.ink
  const tr = useText()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        label ? String(tr(label)) : typeof children === 'string' ? String(tr(children)) : undefined
      }
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'primary'
          ? s.primary
          : kind === 'danger'
            ? s.danger
            : kind === 'secondary'
              ? s.secondary
              : s.plain,
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.75 },
      ]}
    >
      {icon && <Icon name={icon} color={color} size={18} />}
      <Text style={[s.buttonText, { color }]}>{tr(children)}</Text>
    </Pressable>
  )
}
export function Card({ children, style }: { children: ReactNode; style?: any }) {
  return <View style={[s.card, style]}>{children}</View>
}
export function Empty({ text }: { text: string }) {
  return (
    <View style={s.empty}>
      <Icon name="leaf-outline" size={24} color={palette.teal} />
      <Label>{text}</Label>
    </View>
  )
}
export function Busy() {
  return <ActivityIndicator color={palette.teal} style={{ padding: 20 }} />
}
export function Sheet({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const { width } = useWindowDimensions()
  const [reduceMotion, setReduceMotion] = useState(true)
  React.useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => {})
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => subscription.remove()
  }, [])
  return (
    <Modal visible transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View accessibilityViewIsModal style={[s.sheet, { maxWidth: width > 700 ? 560 : undefined }]}>
          <View style={s.sheetHead}>
            <Title>{title}</Title>
            <Button kind="plain" icon="close" label="Close" onPress={onClose}>
              {' '}
            </Button>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingBottom: 12 }}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
export type Field = {
  key: string
  label: string
  type?: 'text' | 'number' | 'multiline' | 'select' | 'toggle' | 'checkbox' | 'password' | 'email'
  options?: string[]
  optionLabels?: Record<string, string>
  required?: boolean
  placeholder?: string
  action?: { label: string; onPress: () => void }
}
export function Form({
  fields,
  initial = {},
  submit,
  button = 'Save',
  translate: provided,
}: {
  fields: Field[]
  initial?: Record<string, any>
  submit: (v: Record<string, any>) => Promise<void>
  button?: string
  translate?: (x: string) => string
}) {
  const contextTranslate = useContext(LanguageContext)
  const translate = provided ?? contextTranslate
  const [values, setValues] = useState<Record<string, any>>(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({})
  const change = (key: string, value: any) => setValues((v) => ({ ...v, [key]: value }))
  async function save() {
    const missing = fields.find(
      (f) => f.required && (values[f.key] === undefined || String(values[f.key]).trim() === ''),
    )
    if (missing) {
      setError(translate(missing.label))
      return
    }
    setBusy(true)
    setError('')
    try {
      await submit(values)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <View style={{ gap: 14 }}>
      {fields.map((f) => (
        <View key={f.key} style={{ gap: 7 }}>
          {f.type !== 'checkbox' && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={s.fieldLabel}>{translate(f.label)}</Text>
            {f.action && <Pressable accessibilityRole="button" onPress={f.action.onPress}><Text style={{ color: palette.teal, fontSize: 13 }}>{translate(f.action.label)}</Text></Pressable>}
          </View>}
          {f.type === 'checkbox' ? (
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!values[f.key] }}
              onPress={() => change(f.key, !values[f.key])} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <View style={{ width: 20, height: 20, borderWidth: 1, borderColor: palette.line, borderRadius: 4, backgroundColor: values[f.key] ? palette.teal : palette.white, alignItems: 'center', justifyContent: 'center' }}>
                {!!values[f.key] && <Icon name="checkmark" color="white" size={15} />}
              </View><Text style={s.label}>{translate(f.label)}</Text>
            </Pressable>
          ) : f.type === 'toggle' ? (
            <Switch
              accessibilityLabel={translate(f.label)}
              value={!!values[f.key]}
              onValueChange={(v) => change(f.key, v)}
              trackColor={{ true: palette.teal }}
            />
          ) : f.type === 'select' ? (
            <View style={s.wrap}>
              {f.options?.map((o) => (
                <Pressable
                  key={o}
                  accessibilityRole="button"
                  accessibilityState={{ selected: values[f.key] === o }}
                  onPress={() => change(f.key, o)}
                  style={[s.chip, values[f.key] === o && s.chipSelected]}
                >
                  <Text style={{ color: values[f.key] === o ? 'white' : palette.ink }}>{translate(f.optionLabels?.[o] ?? o)}</Text>
                </Pressable>
              ))}
            </View>
          ) : f.type === 'password' ? (
            <View style={{ position: 'relative' }}>
              <TextInput accessibilityLabel={translate(f.label)} value={String(values[f.key] ?? '')}
                onChangeText={(v) => change(f.key, v)} placeholder={f.placeholder} secureTextEntry={!visiblePasswords[f.key]}
                autoCapitalize="none" style={[s.input, { paddingRight: 48 }]} />
              <Pressable accessibilityRole="button" accessibilityLabel={visiblePasswords[f.key] ? 'Hide password' : 'Show password'}
                onPress={() => setVisiblePasswords((v) => ({ ...v, [f.key]: !v[f.key] }))}
                style={{ position: 'absolute', right: 0, top: 0, bottom: 0, paddingHorizontal: 14, justifyContent: 'center' }}>
                <Icon name={visiblePasswords[f.key] ? 'eye-off-outline' : 'eye-outline'} color={palette.muted} />
              </Pressable>
            </View>
          ) : (
            <TextInput
              accessibilityLabel={translate(f.label)}
              value={String(values[f.key] ?? '')}
              onChangeText={(v) => change(f.key, v)}
              placeholder={f.placeholder}
              placeholderTextColor="#788889"
              autoCapitalize={f.type === 'email' ? 'none' : 'sentences'}
              keyboardType={
                f.type === 'number' ? 'decimal-pad' : f.type === 'email' ? 'email-address' : 'default'
              }
              multiline={f.type === 'multiline'}
              style={[s.input, f.type === 'multiline' && { minHeight: 80, textAlignVertical: 'top' }]}
            />
          )}
        </View>
      ))}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {busy ? <Busy /> : <Button onPress={save}>{translate(button)}</Button>}
    </View>
  )
}
const makeStyles = () =>
  StyleSheet.create({
    label: { fontFamily: 'Figtree_400Regular', color: palette.muted, fontSize: 15, lineHeight: 22 },
    title: { fontFamily: Platform.select({ web: 'Georgia', default: 'Fraunces_600SemiBold' }), fontSize: 25, color: palette.ink },
    button: {
      minHeight: 46,
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    primary: { backgroundColor: palette.teal },
    danger: { backgroundColor: palette.danger },
    secondary: { backgroundColor: palette.white, borderWidth: 1, borderColor: palette.line },
    plain: { backgroundColor: 'transparent' },
    buttonText: { fontFamily: 'Figtree_600SemiBold', fontSize: 15 },
    card: {
      backgroundColor: palette.white,
      borderWidth: 1,
      borderColor: palette.line,
      borderRadius: 12,
      padding: 18,
      gap: 14,
    },
    empty: { alignItems: 'center', padding: 24, gap: 8 },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(10,32,35,.58)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 14,
    },
    sheet: {
      width: '100%',
      maxHeight: '90%',
      backgroundColor: palette.paper,
      borderRadius: 14,
      padding: 22,
      gap: 16,
    },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    fieldLabel: { fontFamily: 'Figtree_600SemiBold', fontSize: 15, color: palette.ink },
    input: {
      borderWidth: 1,
      borderColor: palette.line,
      backgroundColor: palette.white,
      borderRadius: 8,
      padding: 13,
      minHeight: 48,
      fontFamily: 'Figtree_400Regular',
      fontSize: 16,
      color: palette.ink,
    },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderWidth: 1,
      borderColor: palette.line,
      borderRadius: 20,
      backgroundColor: palette.white,
    },
    chipSelected: { backgroundColor: palette.teal, borderColor: palette.teal },
    error: { color: palette.danger, fontFamily: 'Figtree_600SemiBold' },
  })
let cachedStyles = makeStyles()
let cachedDark = false
export const s = new Proxy(cachedStyles, {
  get(_target, key: keyof typeof cachedStyles) {
    if (cachedDark !== dark) {
      cachedStyles = makeStyles()
      cachedDark = dark
    }
    return cachedStyles[key]
  },
})
