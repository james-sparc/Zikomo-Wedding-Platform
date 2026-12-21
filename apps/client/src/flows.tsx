import React, { useEffect, useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import Svg, { Path, Rect } from 'react-native-svg'
import QRCode from 'qrcode'
import * as Clipboard from 'expo-clipboard'
import * as DocumentPicker from 'expo-document-picker'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  formatDate,
  formatTime,
  zonedInstant,
  type Registration,
  type Slot,
  type Wedding,
} from '@zikomo/domain'
import { Button, Form, Icon, Label, Sheet, Title, palette, s, type Field } from './ui'
import { db, errorMessage, rpc } from './api'
import { useChallenge } from './challenge'
import { isTauri } from './tauri'
import { WebScanner } from './WebScanner'

export function QR({ value }: { value: string }) {
  const qr = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules
  let path = ''
  for (let y = 0; y < qr.size; y++)
    for (let x = 0; x < qr.size; x++) if (qr.get(y, x)) path += 'M' + (x + 3) + ' ' + (y + 3) + 'h1v1h-1z'
  return (
    <Svg width={180} height={180} viewBox={'0 0 ' + (qr.size + 6) + ' ' + (qr.size + 6)}>
      <Rect width="100%" height="100%" fill="white" />
      <Path d={path} fill={palette.deep} />
    </Svg>
  )
}
export function Scanner({ onCode, onClose }: { onCode: (v: string) => void; onClose: () => void }) {
  return Platform.OS === 'web' ? <WebScanner onCode={onCode} onClose={onClose} /> :
    <NativeScanner onCode={onCode} onClose={onClose} />
}
function NativeScanner({ onCode, onClose }: { onCode: (v: string) => void; onClose: () => void }) {
  const [permission, request] = useCameraPermissions()
  const [scanned, setScanned] = useState(false)
  return (
    <Sheet title="Scan QR" onClose={onClose}>
      {!permission?.granted ? (
        <>
          <Label>Camera access is needed to scan a code.</Label>
          <Button onPress={() => void request()}>Allow camera</Button>
        </>
      ) : (
        <CameraView
          style={{ height: 300 }}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            scanned
              ? undefined
              : ({ data }) => {
                  setScanned(true)
                  onClose()
                  onCode(data)
                }
          }
        />
      )}
    </Sheet>
  )
}
export function InviteSheet({ w, onClose }: { w: Wedding; onClose: () => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    rpc<string>('wedding_code', { w: w.id })
      .then(setCode)
      .catch((e) => setError(errorMessage(e)))
  }, [w.id])
  const link =
    isTauri() && !process.env.EXPO_PUBLIC_WEB_URL ? 'zikomo://join/' + code :
      (process.env.EXPO_PUBLIC_WEB_URL ||
        (Platform.OS === 'web' ? window.location.origin : 'https://zikomo.example')) + '/join/' + code
  return (
    <Sheet title="Invitation & QR" onClose={onClose}>
      <Title>{w.names}</Title>
      {code && (
        <>
          <View style={{ alignItems: 'center' }}>
            <QR value={link} />
          </View>
          <Label>{code}</Label>
          <Button onPress={() => void Clipboard.setStringAsync(link)}>Copy invitation link</Button>
          <Button
            kind="secondary"
            onPress={() => {
              rpc<string>('wedding_code', { w: w.id, regenerate: true })
                .then(setCode)
                .catch((e) => setError(errorMessage(e)))
            }}
          >
            Regenerate code
          </Button>
        </>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
    </Sheet>
  )
}
const createFields: Field[][] = [
  [
    { key: 'names', label: 'Name', required: true, placeholder: 'Names of the couple' },
    { key: 'date', label: 'Date and time', required: true, placeholder: 'YYYY-MM-DD HH:mm' },
    { key: 'venue', label: 'Venue', required: true },
    { key: 'country', label: 'Country', required: true },
    { key: 'region', label: 'Region', required: true },
    { key: 'timezone', label: 'Time zone', required: true },
    { key: 'language', label: 'Language', type: 'select', options: ['en', 'ny', 'sw', 'fr'] },
    { key: 'currency', label: 'Currency', required: true },
  ],
  [
    { key: 'visibility', label: 'Visibility', type: 'select', options: ['private', 'public'] },
    { key: 'access_type', label: 'Access', type: 'select', options: ['open', 'invite'] },
    { key: 'opens', label: 'Registration opens', required: true, placeholder: 'YYYY-MM-DD HH:mm' },
    { key: 'closes', label: 'Registration closes', required: true, placeholder: 'YYYY-MM-DD HH:mm' },
    { key: 'procession', label: 'Procession starts', required: true, placeholder: 'YYYY-MM-DD HH:mm' },
    { key: 'max', label: 'Maximum slots', type: 'number', required: true },
    { key: 'approval', label: 'Song approval', type: 'toggle' },
  ],
]
export function CreateSheet({
  onClose,
  onCreated,
  t,
}: {
  onClose: () => void
  onCreated: (id: string) => void
  t: (x: string) => string
}) {
  const [step, setStep] = useState(0)
  const [first, setFirst] = useState<Record<string, any>>({})
  const [cover, setCover] = useState('')
  const [uploadError, setUploadError] = useState('')
  async function uploadCover() {
    try {
      setUploadError('')
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      })
      if (picked.canceled) return
      const asset = picked.assets[0]
      if ((asset.size ?? 0) > 5242880) throw new Error('Image must be under 5 MB')
      const bytes = await (await fetch(asset.uri)).arrayBuffer()
      const { data, error } = await db.functions.invoke('cover-upload', {
        body: bytes,
        headers: { 'Content-Type': asset.mimeType || 'image/jpeg' },
      })
      if (error) throw error
      setCover(data.path)
    } catch (e) {
      setUploadError(errorMessage(e))
    }
  }
  return (
    <Sheet title={t('Create wedding') + ' · ' + (step + 1) + '/2'} onClose={onClose}>
      <Form
        key={step}
        translate={t}
        fields={createFields[step]}
        initial={
          step === 0
            ? {
                country: 'Malawi',
                region: '',
                timezone: 'Africa/Blantyre',
                currency: 'MWK',
                language: 'en',
                ...first,
              }
            : { visibility: 'private', access_type: 'open', max: '30', approval: true }
        }
        button={step === 0 ? 'Continue' : 'Create wedding'}
        submit={async (v) => {
          if (step === 0) {
            setFirst(v)
            setStep(1)
            return
          }
          const z = first.timezone
          const max = Number(v.max)
          if (!Number.isInteger(max) || max < 1 || max > 500)
            throw new Error('Maximum slots must be between 1 and 500')
          const id = await rpc<string>('create_wedding', {
            d: {
              ...first,
              starts_at: zonedInstant(first.date, z),
              opens_at: zonedInstant(v.opens, z),
              closes_at: zonedInstant(v.closes, z),
              procession_at: zonedInstant(v.procession, z),
              max_slots: max,
              visibility: v.visibility,
              access_type: v.access_type,
              song_approval: v.approval,
              cover_path: cover,
            },
          })
          onCreated(id)
        }}
      />
      {step === 1 && (
        <Button kind="secondary" onPress={() => setStep(0)}>
          Back
        </Button>
      )}
      {step === 0 && (
        <Button kind="secondary" onPress={() => void uploadCover()}>
          {cover ? 'Replace cover image' : 'Upload cover image'}
        </Button>
      )}
      {!!uploadError && <Text style={s.error}>{uploadError}</Text>}
    </Sheet>
  )
}
type Receipt = { id: string; token?: string; values: Record<string, any> }
export function RegisterSheet({
  w,
  code,
  onClose,
  t,
  userId,
  existing,
  existingToken,
  embedded = false,
}: {
  w: Wedding
  code: string
  onClose: () => void
  t: (x: string) => string
  userId?: string
  existing?: Registration
  existingToken?: string
  embedded?: boolean
}) {
  const challenge = useChallenge()
  const [slots, setSlots] = useState<Slot[]>([])
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [editing, setEditing] = useState(false)
  const [entryKind, setEntryKind] = useState<'individual' | 'group'>('individual')
  const [warnedSong, setWarnedSong] = useState('')
  const [loading, setLoading] = useState(true)
  const key = 'zikomo:receipt:' + (userId || 'anonymous') + ':' + w.id
  useEffect(() => {
    rpc<Slot[]>('available_slots', { w: w.id, c: code })
      .then((all) => {
        setSlots(all)
        if (existing) {
          const slot = all.find((x) => x.slot === existing.slot)
          setReceipt({
            id: existing.id,
            token: existingToken,
            values: {
              ...existing,
              slotLabel: slot ? formatTime(slot.time, w.timezone) + ' · ' + slot.slot : '',
            },
          })
        }
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
    if (!existing)
      AsyncStorage.getItem(key).then((v) => {
        if (v) setReceipt(JSON.parse(v))
      })
  }, [w.id, code])
  const choices = slots.filter((x) => x.available || x.slot === receipt?.values.slot)
  const labels = choices.map((x) => formatTime(x.time, w.timezone) + ' · ' + x.slot)
  const fields: Field[] = [
    { key: 'kind', label: 'Role', type: 'select', options: ['individual', 'group'] },
    { key: 'name', label: 'Name', required: true },
    { key: 'people', label: 'People', type: 'number', required: true },
    { key: 'slotLabel', label: 'Slot', type: 'select', options: labels, required: true },
    { key: 'song', label: 'Song' },
    { key: 'song_link', label: 'Song link' },
    { key: 'note', label: 'Note', type: 'multiline' },
    { key: 'consent', label: 'Consent', type: 'toggle' },
  ]
  async function cancel() {
    if (!receipt) return
    try {
      await rpc('register_slot', {
        w: w.id,
        c: code,
        d: {},
        rid: receipt.id,
        token: receipt.token ?? null,
        cancel: true,
      })
      await AsyncStorage.removeItem(key)
      setReceipt(null)
      setEditing(false)
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  const content = <>
      <Label>
        {w.names} · {formatDate(w.starts_at, w.timezone)}
      </Label>
      {loading ? (
        <Label>Loading…</Label>
      ) : receipt && !editing ? (
        <>
          <Title>{receipt.values.name}</Title>
          <Label>
            {t('Slot')} · {receipt.values.slotLabel}
          </Label>
          <Button kind="secondary" onPress={() => { setEntryKind(receipt.values.kind === 'group' ? 'group' : 'individual'); setEditing(true) }}>
            {t('Edit')}
          </Button>
          <Button kind="danger" onPress={() => void cancel()}>
            {t('Cancel')}
          </Button>
          {!userId && receipt.token && (
            <Button
              kind="secondary"
              onPress={() => {
                const base =
                  process.env.EXPO_PUBLIC_WEB_URL || (Platform.OS === 'web' ? window.location.origin : '')
                if (!base) {
                  setError('Configure the public web URL to share this link')
                  return
                }
                const fragment = new URLSearchParams({ token: receipt.token!, code }).toString()
                void Clipboard.setStringAsync(
                  base.replace(/\/$/, '') + '/edit/' + w.id + '/' + receipt.id + '#' + fragment,
                )
              }}
            >
              Copy private edit link
            </Button>
          )}
        </>
      ) : (
        <>
        {embedded && <View style={{ gap: 10 }}>
          <Text style={s.fieldLabel}>Who’s joining?</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(['individual', 'group'] as const).map((kind) => <Pressable key={kind} accessibilityRole="button"
              accessibilityState={{ selected: entryKind === kind }} onPress={() => setEntryKind(kind)}
              style={{ flex: 1, gap: 5, padding: 12, borderRadius: 9, borderWidth: 1,
                borderColor: entryKind === kind ? palette.teal : palette.line, backgroundColor: entryKind === kind ? palette.soft : palette.white }}>
              <Icon name={kind === 'individual' ? 'person-outline' : 'people-outline'} color={palette.teal} />
              <Text style={s.fieldLabel}>{kind === 'individual' ? 'Just me' : 'We’re a group'}</Text>
              <Label style={{ fontSize: 12 }}>{kind === 'individual' ? 'Individual guest' : 'Family or friends'}</Label>
            </Pressable>)}
          </View>
        </View>}
        <Form
          key={editing ? 'edit' : 'new'}
          button={embedded ? 'Reserve my place' : 'Save'}
          fields={embedded ? fields.filter((f) => f.key !== 'kind' && (f.key !== 'people' || entryKind === 'group')).map((f) =>
            f.key === 'consent' ? { ...f, type: 'checkbox' as const, label: 'I agree to share my registration details with the event team.' } : f) : fields}
          translate={t}
          initial={
            editing && receipt ? receipt.values : { kind: 'individual', people: '1', slotLabel: labels[0] }
          }
          submit={async (v) => {
            if (!v.consent) throw new Error('Consent is required')
            const slot = choices[labels.indexOf(v.slotLabel)]?.slot
            if (slot === undefined) throw new Error('Choose an available slot')
            if (embedded) v = { ...v, kind: entryKind }
            const people = v.kind === 'group' ? Number(v.people) : 1
            if (!Number.isInteger(people) || people < 1 || people > 20)
              throw new Error('People must be between 1 and 20')
            if (v.song?.trim() && warnedSong !== v.song.trim()) {
              const duplicate = await rpc<boolean>('song_duplicate', { w: w.id, c: code, s: v.song })
              if (duplicate) {
                setWarnedSong(v.song.trim())
                throw new Error('This song is already in the lineup. Submit again to keep it.')
              }
            }
            const values = { ...v, slot, people }
            const ticket = editing ? undefined : await challenge.request('register')
            const result = await rpc<{ id: string; token?: string }>('register_slot', {
              w: w.id,
              c: code,
              d: values,
              rid: editing ? receipt?.id : null,
              token: editing ? receipt?.token : null,
              ticket,
            })
            const saved = { id: result.id, token: result.token ?? receipt?.token, values }
            await AsyncStorage.setItem(key, JSON.stringify(saved))
            setReceipt(saved)
            setEditing(false)
          }}
        />
        </>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
      {editing && (
        <Button kind="secondary" onPress={() => setEditing(false)}>
          {t('Cancel')}
        </Button>
      )}
      {challenge.challenge}
    </>
  return embedded ? <View style={{ gap: 14 }}>{content}</View> : <Sheet title={t('Procession')} onClose={onClose}>{content}</Sheet>
}
export function ConfirmSheet({
  title,
  onClose,
  onConfirm,
}: {
  title: string
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const [error, setError] = useState('')
  return (
    <Sheet title={title} onClose={onClose}>
      <Label>Confirm this action to continue.</Label>
      <Button
        kind="danger"
        onPress={() => {
          onConfirm()
            .then(onClose)
            .catch((e) => setError(errorMessage(e)))
        }}
      >
        Confirm
      </Button>
      <Button kind="secondary" onPress={onClose}>
        Cancel
      </Button>
      {!!error && <Text style={s.error}>{error}</Text>}
    </Sheet>
  )
}
