import React, { useMemo, useState } from 'react'
import { Platform, Text, View, useWindowDimensions } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { errorMessage, rpc } from './api'
import { Button, Card, Empty, Icon, Label, palette as p, s, type IconName } from './ui'
import { serif } from './DesignComponents'

export type ReportData = { summary: Record<string, number>; series: { date: string; primary: number; secondary: number }[] }
export const previewReport: ReportData = {
  summary: { guests: 240, arrivals: 186, processions: 12, rooms: 4, events: 184, organisers: 96, upcoming: 64, past: 120 },
  series: [18, 23, 31, 26, 37, 29, 22].map((n, i) => ({ date: '2026-12-' + String(14 + i).padStart(2, '0'), primary: n, secondary: Math.round(n * .3) })),
}

export function ReportsPanel({ weddingId, platform = false, preview = false }: { weddingId?: string; platform?: boolean; preview?: boolean }) {
  const [days, setDays] = useState(7)
  const [notice, setNotice] = useState('')
  const width = useWindowDimensions().width
  const wide = width >= 1050
  const query = useQuery({ queryKey: ['report', weddingId, platform, days], enabled: !preview && (platform || !!weddingId),
    queryFn: () => rpc<ReportData>(platform ? 'platform_report' : 'workspace_report', platform ? { days } : { w: weddingId, days }) })
  const activity = useQuery({ queryKey: ['report-activity', weddingId, platform], enabled: !preview && (platform || !!weddingId),
    queryFn: () => rpc<{ id: string; action: string; source: string; created_at: string }[]>(
      platform ? 'platform_activity' : 'workspace_activity', platform ? {} : { w: weddingId }) })
  const data = preview ? previewReport : query.data
  const primary = platform ? 'Events created' : 'Guest registrations'
  const secondary = platform ? 'Guest registrations' : 'Guest arrivals'
  const summary = data?.summary ?? {}
  const metrics: { label: string; value: number; note: string; icon: IconName }[] = platform ? [
    { label: 'Events', value: summary.events ?? 0, note: 'Across the platform', icon: 'calendar-outline' },
    { label: 'Organisers', value: summary.organisers ?? 0, note: 'Event owners', icon: 'people-outline' },
    { label: 'Guest registrations', value: summary.guests ?? 0, note: 'Across all events', icon: 'person-add-outline' },
    { label: 'Upcoming events', value: summary.upcoming ?? 0, note: 'Starting in the future', icon: 'time-outline' },
  ] : [
    { label: 'Guest registrations', value: summary.guests ?? 0, note: 'Registered guests', icon: 'people-outline' },
    { label: 'Guest arrivals', value: summary.arrivals ?? 0, note: 'Checked in', icon: 'checkmark-circle-outline' },
    { label: 'Procession groups', value: summary.processions ?? 0, note: 'Active registrations', icon: 'gift-outline' },
    { label: 'Active rooms', value: summary.rooms ?? 0, note: 'Available for entry', icon: 'business-outline' },
  ]
  const series = useMemo(() => {
    const rows = data?.series ?? []
    if (preview) {
      if (days === 7) return rows
      if (days === 30) return Array.from({ length: 30 }, (_, i) => {
        const date = new Date(Date.UTC(2026, 10, 21 + i)).toISOString().slice(0, 10)
        const primary = 9 + ((i * 7 + 3) % 29)
        return { date, primary, secondary: Math.round(primary * .3) }
      })
      return ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'].map((date, i) => ({
        date, primary: 70 + i * 19, secondary: 18 + i * 5,
      }))
    }
    if (days === 0) return rows
    const byDate = new Map(rows.map((r) => [r.date, r]))
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(Date.now() - (days - 1 - i) * 86400000).toISOString().slice(0, 10)
      return byDate.get(date) ?? { date, primary: 0, secondary: 0 }
    })
  }, [data, days, preview])
  const chartSeries = series.slice(-24)
  const max = Math.max(1, ...chartSeries.flatMap((r) => [r.primary, r.secondary]))
  async function exportCsv() {
    const csv = [['Date', primary, secondary], ...series.map((r) => [r.date, String(r.primary), String(r.secondary)])]
      .map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(',')).join('\n')
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
        const link = document.createElement('a'); link.href = url; link.download = 'gather-report.csv'; link.click(); URL.revokeObjectURL(url)
        setNotice('CSV downloaded')
      } else { await Clipboard.setStringAsync(csv); setNotice('CSV copied') }
    } catch (e) { setNotice(errorMessage(e)) }
  }
  if (!preview && query.isLoading) return <Label>Loading report…</Label>
  if (!preview && query.error) return <Card><Label>{errorMessage(query.error)}</Label><Button kind="secondary" onPress={() => void query.refetch()}>Retry</Button></Card>
  if (!data) return <Empty text="Select an event to view its report" />
  const denominator = platform ? Math.max(summary.events ?? 0, 1) : Math.max(summary.guests ?? 0, 1)
  const breakdown = platform ? [['Upcoming', summary.upcoming ?? 0], ['Past', summary.past ?? 0]] as const :
    [['Checked in', summary.arrivals ?? 0], ['Not checked in', Math.max(0, (summary.guests ?? 0) - (summary.arrivals ?? 0))]] as const
  return <View style={{ gap: 16 }}>
    {preview && <Label style={{ color: p.gold }}>Preview data</Label>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 5, padding: 4, borderWidth: 1, borderColor: p.line, backgroundColor: p.white, borderRadius: 8 }}>
        {[[7, '7 days'], [30, '30 days'], [0, 'All time']].map(([n, label]) => <Button key={n} kind={days === n ? 'primary' : 'plain'} onPress={() => { setDays(Number(n)); setNotice('') }}>{label}</Button>)}
      </View>
      <Button kind="secondary" icon="download-outline" onPress={() => void exportCsv()}>{Platform.OS === 'web' ? 'Download CSV' : 'Copy CSV'}</Button>
    </View>
    {!!notice && <Label>{notice}</Label>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {metrics.map((m) => <View key={m.label} style={{ flexGrow: 1, flexBasis: wide ? '22%' : '44%', backgroundColor: p.white, borderWidth: 1, borderColor: p.line, borderRadius: 10, padding: 16, gap: 7 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5 }}>
          <Label>{m.label}</Label><View style={{ backgroundColor: p.soft, borderRadius: 7, padding: 6 }}><Icon name={m.icon} color={p.teal} size={17} /></View>
        </View>
        <Text style={{ color: p.ink, fontFamily: serif, fontSize: 31 }}>{m.value.toLocaleString()}</Text><Label style={{ fontSize: 13 }}>{m.note}</Label>
      </View>)}
    </View>
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
      <Card style={{ flex: 1.8 }}>
        <Text style={[s.fieldLabel, { fontSize: 18 }]}>{platform ? 'Events & registration activity' : 'Guest activity over time'}</Text>
        <Label>{primary} and {secondary.toLowerCase()} for the selected period.</Label>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ height: 190, justifyContent: 'space-between' }}>
            {[1, .75, .5, .25, 0].map((v) => <Label key={v} style={{ fontSize: 10, lineHeight: 12 }}>{Math.round(max * v)}</Label>)}
          </View>
          <View style={{ flex: 1 }}>
            <View accessibilityLabel="Activity bar chart" style={{ height: 190, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
              <View pointerEvents="none" style={{ position: 'absolute', top: 5, left: 0, right: 0, bottom: 5, justifyContent: 'space-between' }}>
                {[0, 1, 2, 3, 4].map((n) => <View key={n} style={{ borderBottomWidth: 1, borderColor: p.line }} />)}
              </View>
              {chartSeries.map((r) => <View key={r.date} accessibilityLabel={r.date + ': ' + r.primary + ', ' + r.secondary}
                style={{ flex: 1, height: '100%', justifyContent: 'center', flexDirection: 'row', alignItems: 'flex-end', gap: 1 }}>
                <View style={{ width: '40%', height: (r.primary / max * 94 + '%') as any, backgroundColor: '#31594b', borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
                <View style={{ width: '40%', height: (r.secondary / max * 94 + '%') as any, backgroundColor: '#b28b60', borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
              </View>)}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 }}>
              {chartSeries.filter((_, i) => i === 0 || i === chartSeries.length - 1 || (chartSeries.length <= 8) || i === Math.floor(chartSeries.length / 2)).map((r) =>
                <Label key={r.date} style={{ fontSize: 10, lineHeight: 14 }}>{new Date(r.date + 'T12:00:00Z').toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</Label>)}
            </View>
          </View>
        </View>
        {series.length > 24 && <Label style={{ fontSize: 12 }}>Chart shows the latest 24 periods. CSV includes the full range.</Label>}
        {!preview && <Label style={{ fontSize: 12 }}>Guest registration trends include records with a recorded creation date.</Label>}
        {!series.length && <Label>No activity in this period.</Label>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <Label style={{ color: '#31594b' }}>● {primary}</Label><Label style={{ color: '#a17d50' }}>● {secondary}</Label>
        </View>
      </Card>
      <Card style={{ flex: 1 }}>
        <Text style={[s.fieldLabel, { fontSize: 18 }]}>{platform ? 'Event status' : 'Attendance breakdown'}</Text>
        <Label>{platform ? 'Events by start date.' : 'Current guest check-in status.'}</Label>
        {breakdown.map(([label, count]) => <View key={label} style={{ gap: 8, paddingVertical: 7 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Label>{label}</Label><Text style={{ color: p.ink, fontFamily: 'Figtree_600SemiBold' }}>{count}</Text></View>
          <View style={{ height: 7, borderRadius: 5, backgroundColor: p.soft, overflow: 'hidden' }}><View style={{ height: 7, width: `${Math.min(100, count / denominator * 100)}%`, backgroundColor: p.teal, borderRadius: 5 }} /></View>
        </View>)}
      </Card>
    </View>
    <Card>
      <Text style={[s.fieldLabel, { fontSize: 18 }]}>{platform ? 'Recent event activity' : 'Recent workspace activity'}</Text>
      <Label>Latest recorded changes and actions.</Label>
      <View style={{ flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderColor: p.line }}>
        {['Activity', 'Type', 'Updated'].map((v) => <Text key={v} style={{ flex: 1, color: p.muted, fontSize: 11, letterSpacing: 1 }}>{v.toUpperCase()}</Text>)}
      </View>
      {(preview ? [
        { id: '1', action: 'room.check_in', source: 'action', created_at: '2026-12-20T10:42:00Z' },
        { id: '2', action: 'guests.created', source: 'record', created_at: '2026-12-20T09:18:00Z' },
      ] : activity.data ?? []).slice(0, 6).map((r) => <View key={r.id} style={{ flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderColor: p.line }}>
        <Text style={{ flex: 1, color: p.ink, fontFamily: 'Figtree_600SemiBold' }}>{r.action}</Text>
        <Label style={{ flex: 1 }}>{r.source}</Label><Label style={{ flex: 1 }}>{new Date(r.created_at).toLocaleDateString()}</Label>
      </View>)}
      {!preview && !activity.isLoading && !activity.data?.length && <Label>{activity.error ? errorMessage(activity.error) : 'No activity yet.'}</Label>}
    </Card>
  </View>
}
