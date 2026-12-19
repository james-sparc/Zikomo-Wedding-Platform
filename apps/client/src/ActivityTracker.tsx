import React, { useEffect, useRef, useState } from 'react'
import { Text, TextInput, View } from 'react-native'
import { errorMessage, rpc } from './api'
import { Button, Card, Empty, Label, palette, s } from './ui'

type Activity = {
  id: string
  actor: string | null
  action: string
  source: 'action' | 'record'
  details?: { id?: string; fields?: string[]; [key: string]: unknown }
  wedding_id?: string
  created_at: string
}

export function ActivityTracker({ weddingId, platform = false }: { weddingId?: string; platform?: boolean }) {
  const [items, setItems] = useState<Activity[]>([])
  const [source, setSource] = useState<'all' | 'action' | 'record'>('all')
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(0)

  async function load(cursor?: Activity) {
    const current = ++request.current
    setLoading(true)
    setError('')
    try {
      const page = await rpc<Activity[]>(platform ? 'platform_activity' : 'workspace_activity', {
        ...(platform ? {} : { w: weddingId }),
        source_filter: source === 'all' ? null : source,
        action_search: search || null,
        before_time: cursor?.created_at ?? null,
        before_id: cursor?.id ?? null,
      })
      if (current !== request.current) return
      setItems((previous) => (cursor ? [...previous, ...page] : page))
      setMore(page.length === 50)
    } catch (e) {
      if (current === request.current) setError(errorMessage(e))
    } finally {
      if (current === request.current) setLoading(false)
    }
  }
  useEffect(() => {
    setItems([])
    setMore(false)
    void load()
    return () => { request.current++ }
  }, [weddingId, platform, source, search])

  return (
    <Card>
      <Label>{platform ? 'Platform activity history' : 'Workspace activity history'}</Label>
      <View style={s.wrap}>
        {(['all', 'action', 'record'] as const).map((value) => (
          <Button key={value} kind={source === value ? 'primary' : 'secondary'} onPress={() => setSource(value)}>
            {value === 'all' ? 'All activity' : value === 'action' ? 'Actions' : 'Record changes'}
          </Button>
        ))}
      </View>
      <TextInput accessibilityLabel="Search activity" placeholder="Search activity" value={input}
        onChangeText={setInput} onSubmitEditing={() => setSearch(input.trim())}
        placeholderTextColor={palette.muted}
        style={{ color: palette.ink, borderColor: palette.line, borderWidth: 1, borderRadius: 8, padding: 12 }} />
      <View style={s.wrap}>
        <Button kind="secondary" onPress={() => setSearch(input.trim())}>Search</Button>
        <Button kind="secondary" disabled={loading} onPress={() => void load()}>Refresh</Button>
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: palette.danger }}>{error}</Text>}
      {!loading && !error && !items.length && <Empty text="No activity found" />}
      {items.map((item) => (
        <View key={item.id} style={{ gap: 4, paddingVertical: 10, borderBottomWidth: 1, borderColor: palette.line }}>
          <Text style={s.fieldLabel}>{item.action}</Text>
          <Label>{new Date(item.created_at).toLocaleString()}</Label>
          {platform ? <Label>{'Workspace: ' + item.wedding_id}</Label> : <Label>{item.actor ? 'Actor: ' + item.actor : 'Anonymous or system'}</Label>}
          {!!item.details?.id && <Label>{'Record: ' + item.details.id}</Label>}
          {!!item.details?.fields?.length && <Label>{'Fields: ' + item.details.fields.join(', ')}</Label>}
          {!!item.details?.room && <Label>{'Room: ' + String(item.details.room)}</Label>}
          {!!item.details?.guest && <Label>{'Guest: ' + String(item.details.guest)}</Label>}
          {!!item.details?.method && <Label>{'Method: ' + String(item.details.method)}</Label>}
        </View>
      ))}
      {more && <Button kind="secondary" disabled={loading} onPress={() => void load(items[items.length - 1])}>Load more</Button>}
      {loading && <Label>Loading</Label>}
    </Card>
  )
}
