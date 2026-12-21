import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import { useRouter } from 'expo-router'
import * as Linking from 'expo-linking'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  activeQueue,
  can,
  formatDate,
  formatTime,
  type Permission,
  type Registration,
  type Wedding,
} from '@gather/domain'
import { translate } from '../../../packages/domain/src/translations'
import '../../../packages/domain/src/extra-translations'
import { configureConnection, configured, db, errorMessage, rows, rpc } from './api'
import { AuthSheet } from './auth'
import { clearUserCache, useWorkspace, type SessionUser } from './workspace-data'
import { ConfirmSheet, CreateSheet, InviteSheet, QR, RegisterSheet, Scanner } from './flows'
import { Management } from './management'
import { ActivityTracker } from './ActivityTracker'
import { PublicLanding } from './PublicLanding'
import { Brand } from './DesignComponents'
import { ThemeToggle, useTheme } from './Theme'
import { ReportsPanel } from './ReportsPanel'
import { DashboardHero, DashboardStats, OverviewPanels } from './DashboardCards'
import { enablePush, unregisterPush } from './push'
import { track } from './telemetry'
import { useChallenge } from './challenge'
import { CreateEventSheet, EventRegistrationSheet, RoomEntry, RoomsPanel, roomToken } from './EventFeatures'
import {
  Button,
  Busy,
  Card,
  Empty,
  Form,
  Icon,
  Label,
  LanguageContext,
  Sheet,
  Title,
  palette as p,
  s,
  type IconName,
} from './ui'

const navigation: { name: string; icon: IconName; permission?: Permission }[] = [
  { name: 'Overview', icon: 'grid-outline' },
  { name: 'Procession', icon: 'gift-outline', permission: 'queue' },
  { name: 'Guests', icon: 'people-outline', permission: 'attendance' },
  { name: 'Rooms', icon: 'business-outline', permission: 'attendance' },
  { name: 'Programme', icon: 'calendar-outline' },
  { name: 'My tasks', icon: 'checkbox-outline' },
  { name: 'Team', icon: 'person-add-outline', permission: 'team' },
  { name: 'Checklist', icon: 'checkbox-outline', permission: 'checklist' },
  { name: 'Budget', icon: 'wallet-outline', permission: 'budget' },
  { name: 'Pledges', icon: 'heart-outline', permission: 'pledges' },
  { name: 'Reports', icon: 'bar-chart-outline', permission: 'wedding' },
  { name: 'Settings', icon: 'settings-outline', permission: 'wedding' },
  { name: 'Activity', icon: 'time-outline', permission: 'wedding' },
]
type ModalName =
  | 'auth'
  | 'create'
  | 'createevent'
  | 'eventregister'
  | 'roomscan'
  | 'selfroom'
  | 'join'
  | 'scan'
  | 'register'
  | 'invite'
  | 'walkin'
  | 'song'
  | 'profile'
  | 'notifications'
  | 'report'
  | 'guestqr'
  | 'navigation'
  | null
export function Workspace({ initialCode, initialWorkspaceId, initialPage, startCreate, platformReports = false }: {
  initialCode?: string; initialWorkspaceId?: string; initialPage?: string; startCreate?: boolean; platformReports?: boolean
}) {
  const router = useRouter()
  const query = useQueryClient()
  const { width } = useWindowDimensions()
  const { toggle: toggleTheme } = useTheme()
  const wide = width >= 900
  const [user, setUser] = useState<SessionUser | null>(null)
  const [ready, setReady] = useState(false)
  const [, setConnectionVersion] = useState(0)
  const [language, setLanguage] = useState('en')
  const [wid, setWid] = useState<string | null>(initialWorkspaceId || null)
  const [code, setCode] = useState('')
  const [page, setPage] = useState(platformReports ? 'Platform reports' : initialPage || 'My weddings')
  const [modal, setModal] = useState<ModalName>(null)
  const [pendingCreate, setPendingCreate] = useState(false)
  const handledCreate = useRef(false)
  const [selectedRoomToken, setSelectedRoomToken] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [country, setCountry] = useState('')
  const [region, setRegion] = useState('')
  const [date, setDate] = useState('')
  const [songEntry, setSongEntry] = useState<Registration | null>(null)
  const [editingRegistration, setEditingRegistration] = useState<Registration | undefined>(undefined)
  const [confirmation, setConfirmation] = useState<{ action: string; id: string } | null>(null)
  const t = (text: string) => translate(language, text)
  const ws = useWorkspace(user, wid, code)
  const challenge = useChallenge()
  const b = ws.data
  useEffect(() => {
    if (startCreate && user && ready && !handledCreate.current) {
      handledCreate.current = true
      setModal('createevent')
      router.setParams({ create: undefined })
    }
  }, [startCreate, user?.id, ready])
  useEffect(() => {
    AsyncStorage.getItem('zikomo:language').then((v) => {
      if (v) setLanguage(v)
    })
  }, [])
  useEffect(() => {
    if (!configured) {
      setReady(true)
      return
    }
    db.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setReady(true)
    })
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [configured])
  useEffect(() => {
    if (!user || !configured) return
    rows<any>('profiles', ['id', user.id])
      .then((a) => {
        if (a[0]?.language) setLanguage(a[0].language)
        void AsyncStorage.setItem('zikomo:telemetry-consent', String(!!a[0]?.analytics_consent))
      })
      .catch(() => {})
  }, [user?.id])
  useEffect(() => {
    if (user) void track('screen_view')
  }, [page, !!wid, user?.id])
  useEffect(() => {
    if (initialCode && configured) openCode(initialCode).catch((e) => setNotice(errorMessage(e)))
  }, [initialCode])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])
  async function openCode(raw: string) {
    const c = (raw.match(/\/join\/([^/?#]+)/)?.[1] ?? raw).trim().toUpperCase()
    if (process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY) setModal('join')
    const ticket = await challenge.request('lookup')
    const w = await rpc<Wedding | null>('lookup_wedding', { c, ticket })
    if (!w) throw new Error('Wedding not found')
    setCode(c)
    setWid(w.id)
    setPage('Overview')
    setModal(null)
    setSearch('')
  }
  function openWedding(id: string) {
    setCode('')
    setWid(id)
    setPage('Overview')
    setSearch('')
    setModal(null)
  }
  function home() {
    setWid(null)
    setCode('')
    setPage('My weddings')
    setSearch('')
    if (initialCode) router.replace('/')
  }
  async function signOut() {
    if (!ws.online && ws.outbox.length) throw new Error('Sync pending actions before signing out')
    if (ws.outbox.length) throw new Error('Sync pending actions before signing out')
    if (ws.online) await unregisterPush().catch(() => {})
    await AsyncStorage.removeItem('zikomo:telemetry-consent')
    if (user) await clearUserCache(user.id)
    await db.auth.signOut()
    query.clear()
    home()
    setModal(null)
  }
  async function queueAction(action: string, data: Record<string, unknown> = {}) {
    try {
      await ws.enqueue('queue', action, data)
      setModal(null)
      setConfirmation(null)
    } catch (e) {
      setNotice(errorMessage(e))
    }
  }
  async function attend(id: string, present: boolean) {
    try {
      await ws.enqueue('attendance', '', { g: id, present })
    } catch (e) {
      setNotice(errorMessage(e))
    }
  }
  const homeQuery = useQuery({
    queryKey: ['home', user?.id, ws.online],
    enabled: configured && ready && !!user,
    networkMode: 'always',
    queryFn: async () => {
      const cacheKey = 'zikomo:home:' + user!.id
      if (!ws.online) {
        const saved = await AsyncStorage.getItem(cacheKey)
        if (saved)
          return JSON.parse(saved) as {
            weddings: Wedding[]
            members: any[]
            invitations: any[]
            notifications: any[]
          }
        throw new Error('No saved weddings on this device')
      }
      const [members, guest, invitations, notifications] = await Promise.all([
        rows<any>('memberships', ['user_id', user!.id]),
        rows<any>('guests', ['user_id', user!.id]),
        rows<any>('invitations'),
        rows<any>('notifications', ['user_id', user!.id]),
      ])
      const ids = new Set([...members, ...guest].map((x) => x.wedding_id))
      const { data: all, error } = ids.size
        ? await db
            .from('weddings')
            .select('*')
            .in('id', [...ids])
        : { data: [], error: null }
      if (error) throw error
      const contacts = [user!.email?.toLowerCase(), user!.phone].filter(Boolean)
      const result = {
        weddings: (all ?? []) as Wedding[],
        members,
        invitations: invitations.filter((i) => i.status === 'pending' && contacts.includes(i.contact)),
        notifications,
      }
      await AsyncStorage.setItem(cacheKey, JSON.stringify(result))
      return result
    },
  })
  const discover = useQuery({
    queryKey: ['discover', country, region, date, search],
    enabled: configured && ready && page === 'Discover',
    queryFn: async () => {
      let q = db.from('weddings').select('*').eq('visibility', 'public').order('starts_at').limit(100)
      if (country.trim()) q = q.ilike('country', '%' + country.trim().replace(/[%_]/g, '') + '%')
      if (region.trim()) q = q.ilike('region', '%' + region.trim().replace(/[%_]/g, '') + '%')
      if (search.trim()) q = q.ilike('names', '%' + search.trim().replace(/[%_]/g, '') + '%')
      if (/^\d{4}-\d{2}-\d{2}$/.test(date))
        q = q
          .gte('starts_at', date + 'T00:00:00Z')
          .lt('starts_at', new Date(Date.parse(date + 'T00:00:00Z') + 86400000).toISOString())
      const { data, error } = await q
      if (error) throw error
      return (data ?? []) as Wedding[]
    },
  })
  const allowed = useMemo(
    () => navigation.filter((n) => (n.name !== 'My tasks' || !!b?.member) && !(b?.wedding.kind === 'event' && n.name === 'Procession') &&
      (!n.permission || (b && can(b.roles, n.permission)) || (!b && false))),
    [b?.roles, b?.wedding.kind, b?.member],
  )
  const roles = b?.roles ?? []
  const queue = b ? activeQueue(b.registrations) : []
  const current = queue[0]
  const canQueue = can(roles, 'queue'),
    canAttend = can(roles, 'attendance')
  const visit = (name: string) => {
    setPage(name)
    setSearch('')
  }
  async function join() {
    if (!user) {
      setModal('auth')
      return
    }
    try {
      const result = code
        ? await rpc<{ access: string }>('join_wedding', { c: code })
        : await rpc<{ access: string }>('join_public', { w: wid })
      setNotice(result.access === 'pending' ? 'Access request sent' : 'Joined event')
      await ws.refresh()
      await homeQuery.refetch()
    } catch (e) {
      setNotice(errorMessage(e))
    }
  }
  const navButton = (name: string, icon: IconName, onPress: () => void) => (
    <Pressable
      key={name}
      accessibilityRole="button"
      accessibilityState={{ selected: page === name }}
      onPress={onPress}
      style={[styles.navItem, page === name && styles.navSelected]}
    >
      <Icon name={icon} color={page === name ? p.teal : p.muted} />
      <Text style={[styles.navText, page === name && { color: p.teal, fontFamily: 'Figtree_700Bold' }]}>
        {t(name === 'My weddings' ? 'My events' : name)}
      </Text>
    </Pressable>
  )
  const nav = (
    <>
      {wid ? (
        allowed.map((n) => navButton(n.name, n.icon, () => visit(n.name)))
      ) : (
        <>
          {navButton('My weddings', 'albums-outline', () => visit('My weddings'))}
          {navButton('Discover', 'compass-outline', () => visit('Discover'))}
        </>
      )}
    </>
  )
  return (
    <LanguageContext.Provider value={t}>
      <View style={styles.root}>
        {!user && !wid && page === 'My weddings' && ready ? (
          <PublicLanding onCreate={() => router.push('/register?next=create')} onSignIn={() => router.push('/login')}
            onExplore={() => router.push('/dashboard?preview=1')} onGuest={() => router.push('/guest')}
            onJoin={() => setModal('join')} onScan={() => setModal('scan')} onDiscover={() => visit('Discover')}
            onConnect={!configured ? () => visit('Connect') : undefined} />
        ) : <>
        {wide && (
          <View style={styles.sidebar}>
            <Pressable accessibilityRole="button" onPress={home} style={styles.brand}>
              <Brand />
            </Pressable>
            {wid && b && <Pressable accessibilityRole="button" onPress={home} style={styles.switcher}>
              <View style={styles.switcherIcon}><Icon name="calendar-outline" color={p.teal} /></View>
              <View style={{ flex: 1, gap: 2 }}><Text numberOfLines={1} style={s.fieldLabel}>{b.wedding.names}</Text>
                <Label style={{ fontSize: 12 }}>{eventTypeLabel(b.wedding)}</Label></View>
              <Icon name="chevron-down" color={p.muted} size={16} />
            </Pressable>}
            <Label style={styles.sideCaption}>{wid ? 'WORKSPACE' : 'YOUR SPACE'}</Label>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 3 }}>{nav}</ScrollView>
            <View style={{ gap: 8 }}>
              {wid && (
                <Button kind="secondary" icon="arrow-back" onPress={home}>
                  {t('My events')}
                </Button>
              )}
              <Pressable accessibilityRole="button" onPress={() => setModal(user ? 'profile' : 'auth')} style={styles.switcher}>
                <View style={styles.switcherIcon}><Icon name="person-outline" color={p.teal} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text numberOfLines={1} style={s.fieldLabel}>{user?.email || user?.phone || t('Sign in')}</Text>
                  {!!user && <Label style={{ fontSize: 12 }}>{t('Profile')}</Label>}
                </View>
                <Icon name="ellipsis-horizontal" color={p.muted} size={18} />
              </Pressable>
            </View>
          </View>
        )}
        <View style={styles.main}>
          <View style={styles.top}>
            {!wide && (
              <Pressable onPress={home} style={styles.mobileBrand}>
                <Brand />
              </Pressable>
            )}
            {wide && (
              <Text style={styles.crumb}>
                {t('My events')}
                {wid && b ? '  ›  ' + b.wedding.names : ''}
              </Text>
            )}
            <View style={styles.actions}>
              <ThemeToggle />
              {wide && wid && b && can(b.roles, 'wedding') && <Button kind="secondary" icon="share-outline" onPress={() => setModal('invite')}>Share invite</Button>}
              <Button
                kind="plain"
                icon="notifications-outline"
                label="Notifications"
                onPress={() => setModal(user ? 'notifications' : 'auth')}
              >
                {wide ? t('Notifications') : ' '}
              </Button>
              {(!wide || !user) && <Button
                kind="secondary"
                icon="person-circle-outline"
                label={user ? 'Profile' : 'Sign in'}
                onPress={() => setModal(user ? 'profile' : 'auth')}
              >
                {wide ? (user ? t('Profile') : t('Sign in')) : ' '}
              </Button>}
            </View>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            {!configured && (
              <Card>
                <Title>Connect PostgreSQL</Title>
                <Label>Enter the Gather Supabase URL and public key to connect this workspace.</Label>
                <Form
                  fields={[
                    { key: 'url', label: 'Supabase URL', required: true },
                    { key: 'key', label: 'Public anon key', required: true },
                  ]}
                  button="Connect"
                  submit={async (v) => {
                    await configureConnection(v.url, v.key)
                    setConnectionVersion((n) => n + 1)
                    home()
                  }}
                />
              </Card>
            )}
            {!ws.online && (
              <Card style={{ backgroundColor: p.soft }}>
                <Label>
                  {t('Offline')} · {ws.outbox.length} {t('Syncing')}
                </Label>
              </Card>
            )}
            {!!ws.failure && (
              <Card>
                <Text style={s.error}>{ws.failure}</Text>
                <Label>Pending actions need review.</Label>
                <Button
                  onPress={() => {
                    void ws.flush()
                  }}
                >
                  Retry sync
                </Button>
                {ws.outbox.map((o) => (
                  <Button key={o.id} kind="secondary" onPress={() => void ws.discard(o.id)}>
                    Discard {o.action || o.kind}
                  </Button>
                ))}
              </Card>
            )}
            {platformReports && page === 'Platform reports' ? (
              <>
                <View style={styles.heading}><Label style={styles.kicker}>PLATFORM</Label><Title>Platform reports</Title><Label>Activity across all events.</Label></View>
                {user ? <ReportsPanel platform /> : <Card><Label>Sign in with a platform administrator account to view reports.</Label><Button onPress={() => router.push('/login')}>Sign in</Button></Card>}
              </>
            ) : !configured && page === 'Connect' ? null : !wid && page === 'Reports' ? (
              <>
                <View style={styles.heading}><Label style={styles.kicker}>REPORTS</Label><Title>Event reports</Title><Label>Select an event to view its report.</Label></View>
                {!user ? <Button onPress={() => router.push('/login')}>Sign in</Button> :
                  homeQuery.data?.weddings.map((w) => <WeddingCard key={w.id} w={w} roles={[]} onPress={() => { setWid(w.id); setPage('Reports') }} />)}
                {homeQuery.isLoading && user && <Busy />}
                {homeQuery.error && <Text style={s.error}>{errorMessage(homeQuery.error)}</Text>}
                {user && homeQuery.data?.weddings.length === 0 && <Empty text="No events yet" />}
              </>
            ) : !wid ? (
              <>
                <View style={styles.heading}>
                  <Label style={styles.kicker}>GATHER EVENTS</Label>
                  <Title>{t(page === 'My weddings' ? 'My events' : page)}</Title>
                  <Label>Manage your events, guests and programmes in one place.</Label>
                </View>
                <View style={styles.actions}>
                  <Button icon="add" onPress={() => setModal(user ? 'createevent' : 'auth')}>
                    Create event
                  </Button>
                  <Button kind="secondary" icon="heart-outline" onPress={() => setModal(user ? 'create' : 'auth')}>{t('Create wedding')}</Button>
                  <Button kind="secondary" icon="qr-code-outline" onPress={() => setModal('join')}>
                    {t('Join by code')}
                  </Button>
                  <Button kind="plain" icon="scan-outline" onPress={() => setModal('scan')}>
                    Scan QR
                  </Button>
                </View>
                {page === 'My weddings' ? (
                  <>
                    {!user && (
                      <Card>
                        <Title>Your event workspace</Title>
                        <Label>Sign in to see your events and assigned roles.</Label>
                        <Button onPress={() => setModal('auth')}>{t('Sign in')}</Button>
                      </Card>
                    )}
                    {homeQuery.isLoading && user ? <Busy /> : null}
                    {homeQuery.error && <Text style={s.error}>{errorMessage(homeQuery.error)}</Text>}
                    {homeQuery.data?.invitations.map((i) => (
                      <Card key={i.id}>
                        <Title>{t('Invite')}</Title>
                        <Label>{i.role}</Label>
                        <Button
                          onPress={() => {
                            rpc('accept_invite', { i: i.id })
                              .then(() => homeQuery.refetch())
                              .catch((e) => setNotice(errorMessage(e)))
                          }}
                        >
                          {t('Approve')}
                        </Button>
                      </Card>
                    ))}
                    {homeQuery.data?.weddings.map((w) => (
                      <WeddingCard
                        key={w.id}
                        w={w}
                        roles={homeQuery.data.members.filter((m) => m.wedding_id === w.id).map((m) => m.role)}
                        onPress={() => openWedding(w.id)}
                      />
                    ))}
                    {user && homeQuery.data?.weddings.length === 0 && <Empty text={t('No items yet')} />}
                    <Button kind="secondary" icon="compass-outline" onPress={() => visit('Discover')}>
                      {t('Discover')}
                    </Button>
                  </>
                ) : (
                  <>
                    <TextInput
                      style={s.input}
                      placeholder={t('Name')}
                      value={search}
                      onChangeText={setSearch}
                    />
                    <TextInput
                      style={s.input}
                      placeholder={t('Country')}
                      value={country}
                      onChangeText={setCountry}
                    />
                    <TextInput
                      style={s.input}
                      placeholder={t('Region')}
                      value={region}
                      onChangeText={setRegion}
                    />
                    <TextInput style={s.input} placeholder="YYYY-MM-DD" value={date} onChangeText={setDate} />
                    {discover.isLoading && <Busy />}
                    {discover.error && <Text style={s.error}>{errorMessage(discover.error)}</Text>}
                    {discover.data?.map((w) => (
                      <WeddingCard key={w.id} w={w} roles={[]} onPress={() => openWedding(w.id)} />
                    ))}
                    {discover.data?.length === 0 && <Empty text={t('No items yet')} />}
                  </>
                )}
              </>
            ) : (
              <>
                {ws.loading && <Busy />}
                {ws.error && <Text style={s.error}>{errorMessage(ws.error)}</Text>}
                {b && (
                  <>
                    <View style={styles.heading}>
                      <Label style={styles.kicker}>
                        {page === 'Overview' ? formatDate(b.wedding.starts_at, b.wedding.timezone, language) : b.wedding.country} · {b.wedding.region}
                      </Label>
                      <Title>{page === 'Overview' ? 'Your day, beautifully in sync.' : page === 'Reports' ? 'Event reports' : t(page)}</Title>
                      <Label>{page === 'Overview' ? 'A little overview of everything happening today.' : b.wedding.names}</Label>
                    </View>
                    {page === 'Overview' && (
                      <>
                        <DashboardHero title={b.wedding.names} subtitle={eventTypeLabel(b.wedding) + ' workspace'}
                          dateBadge={eventDateBadge(b.wedding.starts_at, b.wedding.timezone)}
                          meta={b.wedding.venue + '  ·  ' + formatTime(b.wedding.starts_at, b.wedding.timezone, language)}
                          photo={b.wedding.kind !== 'event'} cover={b.wedding.cover_url ? db.storage.from('wedding-covers').getPublicUrl(b.wedding.cover_url).data.publicUrl : undefined} />
                        <DashboardStats stats={[
                          ...(canAttend ? [{ label: 'Guests checked in', value: b.attendance.filter((a) => a.checked_at).length, total: b.guests.length, note: 'Attendance', icon: 'people-outline' as IconName, tone: 'green' as const }] : []),
                          ...(canQueue && b.wedding.kind !== 'event' ? [{ label: 'Procession registrations', value: b.registrations.length, total: b.wedding.max_slots, note: 'Registration', icon: 'gift-outline' as IconName, tone: 'rose' as const }] : []),
                          { label: 'On the programme', value: b.programme.length, note: 'Scheduled', icon: 'calendar-outline', tone: 'gold' },
                        ]} />
                        {(canQueue || canAttend) && <OverviewPanels queue={canQueue && b.wedding.kind !== 'event' ? queue : undefined}
                          guests={canAttend ? b.guests : undefined} checked={b.attendance.filter((a) => a.checked_at).length}
                          total={b.guests.length} paused={b.wedding.paused} onQueue={() => visit('Procession')} onGuests={() => visit('Guests')}
                          onSkip={canQueue && current ? () => setConfirmation({ action: 'skip', id: current.id }) : undefined}
                          onDone={canQueue && current ? () => setConfirmation({ action: 'done', id: current.id }) : undefined}
                          onPause={canQueue ? () => void queueAction('pause') : undefined}
                          onApprove={canQueue ? (id) => void queueAction('approve', { id }) : undefined} />}
                        <Card>
                          <Title>{t('Programme')}</Title>
                          {b.programme.slice().sort((a, c) => a.position - c.position).map((x) => <View key={x.id} style={styles.line}>
                            <Label>{formatTime(x.starts_at, b.wedding.timezone, language)}</Label><Text style={s.fieldLabel}>{x.title}</Text>
                          </View>)}
                          {!b.programme.length && <Empty text={t('No items yet')} />}
                        </Card>
                        {!b.member && (
                          <Card>
                            <Label>
                              {b.wedding.access_type === 'invite' ? t('Request access') : t('Join')}
                            </Label>
                            <Button onPress={() => void join()}>
                              {b.wedding.access_type === 'invite' ? t('Request access') : t('Join')}
                            </Button>
                          </Card>
                        )}
                        {b.wedding.kind !== 'event' ? <Button
                          kind="secondary"
                          icon="gift-outline"
                          onPress={() => {
                            setEditingRegistration(undefined)
                            setModal('register')
                          }}
                        >
                          {t('Register')}
                        </Button> : !b.member && b.wedding.access_type === 'open' && (
                          <Button onPress={() => user ? void join() : setModal('eventregister')}>Register for event</Button>
                        )}
                        {b.wedding.kind === 'event' && can(roles, 'wedding') && (
                          <Button kind="secondary" icon="qr-code-outline" onPress={() => setModal('invite')}>Event invitation & QR</Button>
                        )}
                        {(b.member || b.wedding.kind === 'event') && (
                          <Button kind="secondary" icon="scan-outline" onPress={() => setModal('roomscan')}>Scan room QR to check in</Button>
                        )}
                        {!canAttend && b.guests[0]?.qr_token && (
                          <Button kind="secondary" icon="qr-code-outline" onPress={() => setModal('guestqr')}>
                            My check in QR
                          </Button>
                        )}
                        {!b.member && b.wedding.visibility === 'public' && (
                          <Button kind="plain" onPress={() => setModal('report')}>
                            Report listing
                          </Button>
                        )}
                        {!!b.registrations.length && !canQueue && (
                          <Card>
                            <Title>{t('Procession')}</Title>
                            {b.registrations.map((r) => (
                              <View key={r.id} style={styles.line}>
                                <Label>
                                  {r.name} · {r.status}
                                </Label>
                                {['queued', 'skipped'].includes(r.status) && (
                                  <Button
                                    kind="secondary"
                                    onPress={() => {
                                      setEditingRegistration(r)
                                      setModal('register')
                                    }}
                                  >
                                    {t('Edit')}
                                  </Button>
                                )}
                              </View>
                            ))}
                          </Card>
                        )}
                      </>
                    )}
                    {page === 'My tasks' && <Card><Title>My tasks</Title>
                      {!b.myTasks?.length && <Empty text="No tasks assigned to you" />}
                      {b.myTasks?.map((task) => <View key={task.id} style={styles.line}>
                        <Text style={s.fieldLabel}>{task.title}</Text>
                        <Button kind="secondary" onPress={() => void rpc('set_my_task_done', { w: wid, task_id: task.id, completed: !task.done })
                          .then(() => ws.refresh()).catch((e) => setNotice(errorMessage(e)))}>{task.done ? 'Undo' : 'Done'}</Button>
                      </View>)}
                    </Card>}
                    {page === 'Reports' && can(roles, 'wedding') && <ReportsPanel weddingId={wid} />}
                    {page === 'Reports' && !can(roles, 'wedding') && <Label>Report access requires event administrator permission.</Label>}
                    {page === 'Procession' && canQueue && (
                      <>
                        <Card style={{ backgroundColor: p.deep, borderColor: p.deep }}>
                          <Label style={{ color: p.gold, letterSpacing: 2 }}>
                            {b.wedding.paused
                              ? t('Pause')
                              : current?.status === 'calling'
                                ? t('Now calling')
                                : t('Next up')}
                          </Label>
                          <Text style={styles.heroTitle}>{current?.name ?? t('No items yet')}</Text>
                          <Text style={styles.heroText}>{current?.song || '—'}</Text>
                          {current?.song_link && /^https?:\/\//i.test(current.song_link) && (
                            <Button
                              kind="secondary"
                              onPress={() =>
                                void Linking.openURL(current.song_link).catch((e) =>
                                  setNotice(errorMessage(e)),
                                )
                              }
                            >
                              Open song link
                            </Button>
                          )}
                          <View style={styles.actions}>
                            <Button
                              disabled={!current || b.wedding.paused}
                              onPress={() => void queueAction('call', { id: current.id })}
                            >
                              {t('Call')}
                            </Button>
                            <Button
                              disabled={!current}
                              kind="secondary"
                              onPress={() => current && setConfirmation({ action: 'done', id: current.id })}
                            >
                              {t('Done')}
                            </Button>
                            <Button
                              disabled={!current}
                              kind="secondary"
                              onPress={() => current && setConfirmation({ action: 'skip', id: current.id })}
                            >
                              {t('Skip')}
                            </Button>
                            <Button kind="secondary" onPress={() => void queueAction('pause')}>
                              {b.wedding.paused ? t('Resume') : t('Pause')}
                            </Button>
                          </View>
                        </Card>
                        <View style={styles.actions}>
                          <Button kind="secondary" icon="add" onPress={() => setModal('walkin')}>
                            {t('Walk-in')}
                          </Button>
                          <Button
                            kind="secondary"
                            icon="tv-outline"
                            onPress={() => {
                              rpc<string>('wedding_code', { w: wid })
                                .then((c) => router.push('/display/' + c))
                                .catch((e) => setNotice(errorMessage(e)))
                            }}
                          >
                            {t('Display')}
                          </Button>
                        </View>
                        <Card>
                          <Title>{t('Next up')}</Title>
                          {queue.map((r, i) => (
                            <View key={r.id} style={styles.queueRow}>
                              <Text style={styles.index}>{String(i + 1).padStart(2, '0')}</Text>
                              <View style={{ flex: 1, minWidth: 140, gap: 3 }}>
                                <Text style={s.fieldLabel}>{r.name}</Text>
                                <Label>
                                  {r.song || '—'} · {r.people} {t('People')}
                                </Label>
                              </View>
                              <View
                                style={[styles.actions, width < 600 && { width: '100%', paddingLeft: 36 }]}
                              >
                                {!r.song_approved && (
                                  <Button
                                    kind="secondary"
                                    onPress={() => void queueAction('approve', { id: r.id })}
                                  >
                                    {t('Approve')}
                                  </Button>
                                )}
                                <Button
                                  kind="plain"
                                  onPress={() => {
                                    setSongEntry(r)
                                    setModal('song')
                                  }}
                                >
                                  Song
                                </Button>
                                <Button
                                  kind="plain"
                                  icon="arrow-up"
                                  label="Move up"
                                  disabled={i === 0 || r.status === 'calling'}
                                  onPress={() => void queueAction('move', { id: r.id, direction: 'up' })}
                                >
                                  {' '}
                                </Button>
                                <Button
                                  kind="plain"
                                  icon="arrow-down"
                                  label="Move down"
                                  disabled={i === queue.length - 1 || r.status === 'calling'}
                                  onPress={() => void queueAction('move', { id: r.id, direction: 'down' })}
                                >
                                  {' '}
                                </Button>
                              </View>
                            </View>
                          ))}
                        </Card>
                        {b.registrations.some((r) => r.status === 'skipped') && (
                          <Card>
                            <Title>{t('Skip')}</Title>
                            {b.registrations
                              .filter((r) => r.status === 'skipped')
                              .map((r) => (
                                <View key={r.id} style={styles.line}>
                                  <Label>{r.name}</Label>
                                  <Button
                                    kind="secondary"
                                    onPress={() => void queueAction('restore', { id: r.id })}
                                  >
                                    {t('Resume')}
                                  </Button>
                                </View>
                              ))}
                          </Card>
                        )}
                      </>
                    )}
                    {page === 'Guests' && canAttend && (
                      <Card>
                        <Title>{t('Check in')}</Title>
                        <Label>
                          {b.attendance.filter((a) => a.checked_at).length} / {b.guests.length}
                        </Label>
                        <TextInput
                          style={s.input}
                          value={search}
                          onChangeText={setSearch}
                          placeholder={t('Search')}
                        />
                        <Button kind="secondary" icon="scan-outline" onPress={() => setModal('scan')}>
                          Scan guest QR
                        </Button>
                        {b.guests
                          .filter((g) => g.name.toLowerCase().includes(search.toLowerCase()))
                          .map((g) => {
                            const present = !!b.attendance.find((a) => a.guest_id === g.id)?.checked_at
                            return (
                              <View key={g.id} style={styles.line}>
                                <Text style={[s.fieldLabel, { flex: 1 }]}>{g.name}</Text>
                                <Button kind="secondary" onPress={() => void attend(g.id, !present)}>
                                  {present ? t('Undo') : t('Check in')}
                                </Button>
                              </View>
                            )
                          })}
                      </Card>
                    )}
                    {page === 'Rooms' && canAttend && (
                      <RoomsPanel weddingId={b.wedding.id} staff={canAttend} owner={can(roles, 'wedding')} />
                    )}
                    {page === 'Activity' && can(roles, 'wedding') && <ActivityTracker weddingId={b.wedding.id} />}
                    {page === 'Programme' && !can(roles, 'programme') && (
                      <Card>
                        {b.programme.map((x) => (
                          <View key={x.id} style={styles.line}>
                            <Label>{formatTime(x.starts_at, b.wedding.timezone, language)}</Label>
                            <Text style={s.fieldLabel}>{x.title}</Text>
                            <Label>{x.notes}</Label>
                          </View>
                        ))}
                        {!b.programme.length && <Empty text={t('No items yet')} />}
                      </Card>
                    )}
                    {['Guests', 'Programme', 'Team', 'Checklist', 'Budget', 'Pledges', 'Settings'].includes(
                      page,
                    ) &&
                      (page === 'Programme'
                        ? can(roles, 'programme')
                        : page === 'Guests'
                          ? can(roles, 'guests')
                          : true) &&
                      (page !== 'Programme' || can(roles, 'programme')) && (
                        <Management page={page} b={b} refresh={ws.refresh} t={t} />
                      )}
                  </>
                )}
              </>
            )}
          </ScrollView>
          {!wide && <View style={styles.tabBar}>
            {(wid ? allowed.filter((n) => ['Overview', 'Guests', 'Programme'].includes(n.name)) : [
              { name: 'My weddings', icon: 'albums-outline' as IconName },
              { name: 'Discover', icon: 'compass-outline' as IconName },
            ]).map((n) => <Pressable key={n.name} accessibilityRole="button" accessibilityState={{ selected: page === n.name }}
              onPress={() => visit(n.name)} style={styles.tabItem}>
              <Icon name={n.icon} color={page === n.name ? p.teal : p.muted} />
              <Text style={[styles.tabText, page === n.name && { color: p.teal }]}>{t(n.name === 'My weddings' ? 'My events' : n.name)}</Text>
            </Pressable>)}
            <Pressable accessibilityRole="button" onPress={() => setModal('navigation')} style={styles.tabItem}>
              <Icon name="menu-outline" color={p.muted} /><Text style={styles.tabText}>More</Text>
            </Pressable>
          </View>}
        </View>
        </>}
        {!!notice && (
          <View accessibilityLiveRegion="polite" style={styles.toast}>
            <Text style={{ color: 'white' }}>{notice}</Text>
          </View>
        )}
        {modal === 'navigation' && <Sheet title="Navigation" onClose={() => setModal(null)}>
          {wid && <Button kind="secondary" icon="arrow-back" onPress={() => { setModal(null); home() }}>My events</Button>}
          {(wid ? allowed : [{ name: 'My weddings', icon: 'albums-outline' as IconName }, { name: 'Discover', icon: 'compass-outline' as IconName }])
            .map((n) => <Button key={n.name} kind={page === n.name ? 'primary' : 'secondary'} icon={n.icon}
              onPress={() => { visit(n.name); setModal(null) }}>{t(n.name === 'My weddings' ? 'My events' : n.name)}</Button>)}
        </Sheet>}
        {modal === 'auth' && <AuthSheet t={t} onClose={() => {
          if (!pendingCreate) { setModal(null); return }
          void db.auth.getSession().then(({ data }) => {
            setPendingCreate(false)
            setModal(data.session ? 'createevent' : null)
          }).catch(() => { setPendingCreate(false); setModal(null) })
        }} />}
        {modal === 'create' && (
          <CreateSheet
            t={t}
            onClose={() => setModal(null)}
            onCreated={(id) => {
              openWedding(id)
              void homeQuery.refetch()
            }}
          />
        )}
        {modal === 'createevent' && <CreateEventSheet onClose={() => setModal(null)} onCreated={(id) => {
          openWedding(id)
          void homeQuery.refetch()
        }} />}
        {modal === 'eventregister' && b && <EventRegistrationSheet event={b.wedding} code={code} onClose={() => {
          setModal(null)
          void ws.refresh()
        }} />}
        {modal === 'roomscan' && <Scanner onClose={() => setModal(null)} onCode={(raw) => {
          const token = roomToken(raw)
          if (!token) { setNotice('Invalid room QR'); return }
          setSelectedRoomToken(token)
          setModal('selfroom')
        }} />}
        {modal === 'selfroom' && <Sheet title="Room check-in" onClose={() => setModal(null)}>
          <RoomEntry token={selectedRoomToken} expectedEvent={b?.wedding.id} />
        </Sheet>}
        {modal === 'join' && (
          <Sheet title={t('Join by code')} onClose={() => setModal(null)}>
            <Form
              fields={[{ key: 'code', label: 'Join code', required: true }]}
              button={t('Join')}
              translate={t}
              submit={(v) => openCode(v.code)}
            />
            {challenge.challenge}
          </Sheet>
        )}
        {modal === 'scan' && (
          <Scanner
            onClose={() => setModal(null)}
            onCode={(raw) => {
              const token = roomToken(raw)
              if (token) {
                setSelectedRoomToken(token)
                setModal('selfroom')
                return
              }
              if (page === 'Guests' && b) {
                const g = b.guests.find((x) => x.qr_token === raw)
                if (g) void attend(g.id, true)
                else setNotice('Guest not found')
              } else openCode(raw).catch((e) => setNotice(errorMessage(e)))
            }}
          />
        )}
        {modal === 'register' && b && (
          <RegisterSheet
            w={b.wedding}
            code={code}
            userId={user?.id}
            existing={editingRegistration}
            t={t}
            onClose={() => {
              setModal(null)
              void ws.refresh()
            }}
          />
        )}
        {modal === 'invite' && b && <InviteSheet w={b.wedding} onClose={() => setModal(null)} />}
        {modal === 'guestqr' && b?.guests[0] && (
          <Sheet title="My check in QR" onClose={() => setModal(null)}>
            <View style={{ alignItems: 'center' }}>
              <QR value={b.guests[0].qr_token} />
            </View>
          </Sheet>
        )}
        {modal === 'walkin' && (
          <Sheet title={t('Walk-in')} onClose={() => setModal(null)}>
            <Form
              fields={[
                { key: 'name', label: 'Name', required: true },
                { key: 'song', label: 'Song' },
              ]}
              submit={(v) => queueAction('walkin', v)}
              translate={t}
            />
          </Sheet>
        )}
        {modal === 'song' && songEntry && (
          <Sheet title={t('Song')} onClose={() => setModal(null)}>
            <Form
              fields={[
                { key: 'song', label: 'Song' },
                { key: 'song_link', label: 'Song link' },
              ]}
              initial={songEntry}
              translate={t}
              submit={(v) => queueAction('song', { ...v, id: songEntry.id })}
            />
          </Sheet>
        )}
        {confirmation && (
          <ConfirmSheet
            title={t(confirmation.action === 'done' ? 'Done' : 'Skip')}
            onClose={() => setConfirmation(null)}
            onConfirm={() => queueAction(confirmation.action, { id: confirmation.id })}
          />
        )}
        {modal === 'profile' && user && (
          <ProfileSheet
            user={user}
            language={language}
            setLanguage={(v) => {
              setLanguage(v)
              void AsyncStorage.setItem('zikomo:language', v)
            }}
            onClose={() => setModal(null)}
            onSignOut={signOut}
            t={t}
            onTheme={toggleTheme}
          />
        )}
        {modal === 'notifications' && <NotificationSheet user={user} onClose={() => setModal(null)} t={t} />}
        {modal === 'report' && wid && (
          <Sheet title="Report listing" onClose={() => setModal(null)}>
            <Form
              fields={[{ key: 'reason', label: 'Note', type: 'multiline', required: true }]}
              submit={async (v) => {
                await rpc('report_listing', { w: wid, reason: v.reason })
                setModal(null)
                setNotice('Report submitted')
              }}
            />
          </Sheet>
        )}
      </View>
    </LanguageContext.Provider>
  )
}
function eventDateBadge(starts: string, timezone: string) {
  const date = new Date(starts)
  if (!Number.isFinite(date.getTime())) return undefined
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, month: 'short', day: '2-digit', year: 'numeric' }).formatToParts(date)
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
    return { month: part('month').toUpperCase(), day: part('day'), year: part('year') }
  } catch { return undefined }
}
function eventTypeLabel(w: Wedding) {
  const value = w.event_type ?? (w.kind === 'event' ? 'other' : 'wedding')
  return value.charAt(0).toUpperCase() + value.slice(1)
}
function WeddingCard({ w, roles, onPress }: { w: Wedding; roles: string[]; onPress: () => void }) {
  const days = Math.ceil((new Date(w.starts_at).getTime() - Date.now()) / 86400000)
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Card>
        <Label style={styles.kicker}>
          {eventTypeLabel(w)} · {w.country} · {w.region}
        </Label>
        <Title>{w.names}</Title>
        <Label>
          {formatDate(w.starts_at, w.timezone)} · {w.venue}
        </Label>
        {days >= 0 && (
          <Label>{new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(days, 'day')}</Label>
        )}
        <View style={s.wrap}>
          {roles.map((r) => (
            <View key={r} style={s.chip}>
              <Text style={s.fieldLabel}>{w.kind === 'event' && r === 'couple' ? 'Organizer' : r}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Pressable>
  )
}
function ProfileSheet({
  user,
  language,
  setLanguage,
  onClose,
  onSignOut,
  t,
  onTheme,
}: {
  user: SessionUser
  language: string
  setLanguage: (v: string) => void
  onClose: () => void
  onSignOut: () => Promise<void>
  t: (x: string) => string
  onTheme: () => void
}) {
  const router = useRouter()
  const [confirm, setConfirm] = useState(false)
  const [exported, setExported] = useState('')
  const [error, setError] = useState('')
  const [admin, setAdmin] = useState(false)
  const [showActivity, setShowActivity] = useState(false)
  const [reports, setReports] = useState<any[] | null>(null)
  const [profile, setProfile] = useState<Record<string, any>>({})
  useEffect(() => {
    rows<any>('profiles', ['id', user.id])
      .then((a) => setProfile(a[0] ?? {}))
      .catch((e) => setError(errorMessage(e)))
    rpc<boolean>('is_admin')
      .then(setAdmin)
      .catch(() => {})
  }, [user.id])
  async function loadReports() {
    try {
      setReports(await rows('reports'))
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  return (
    <Sheet title={t('Profile')} onClose={onClose}>
      <Label>{user.email || user.phone || user.id}</Label>
      <Button kind="secondary" onPress={onTheme}>
        Switch theme
      </Button>
      <Button
        kind="secondary"
        onPress={() => {
          const next = !profile.analytics_consent
          rpc('set_analytics_consent', { consent: next })
            .then(() => {
              setProfile((v) => ({ ...v, analytics_consent: next }))
              return AsyncStorage.setItem('zikomo:telemetry-consent', String(next))
            })
            .catch((e) => setError(errorMessage(e)))
        }}
      >
        Diagnostics and analytics · {profile.analytics_consent ? 'On' : 'Off'}
      </Button>
      <Button
        kind="secondary"
        onPress={() => {
          enablePush()
            .then(() => setExported('Push notifications enabled'))
            .catch((e) => setError(errorMessage(e)))
        }}
      >
        Enable push notifications
      </Button>
      <Form
        key={profile.id || 'loading'}
        fields={[
          { key: 'name', label: 'Name', required: true },
          { key: 'language', label: 'Language', type: 'select', options: ['en', 'ny', 'sw', 'fr'] },
          ...['email', 'push', 'sms'].map((k) => ({
            key: k,
            label: k.toUpperCase(),
            type: 'toggle' as const,
          })),
        ]}
        initial={{ name: profile.name, language, ...profile.notifications }}
        translate={t}
        submit={async (v) => {
          await rpc('update_profile', {
            d: {
              name: v.name,
              language: v.language,
              notifications: { email: v.email, push: v.push, sms: v.sms },
            },
          })
          setLanguage(v.language)
          onClose()
        }}
      />
      <Button
        kind="secondary"
        onPress={() => {
          rpc('account_export')
            .then((v) => setExported(JSON.stringify(v, null, 2)))
            .catch((e) => setError(errorMessage(e)))
        }}
      >
        Export data
      </Button>
      {!!exported && (
        <Text selectable style={s.label}>
          {exported}
        </Text>
      )}
      {admin && (
        <>
          <Button kind="secondary" onPress={() => { onClose(); router.push('/admin') }}>Site administration</Button>
          <Button kind="secondary" onPress={() => { onClose(); router.push('/admin/reports') }}>Platform reports</Button>
          <Button kind="secondary" onPress={() => setShowActivity((v) => !v)}>
            Platform activity
          </Button>
          {showActivity && <ActivityTracker platform />}
          <Button kind="secondary" onPress={() => void loadReports()}>
            Moderation console
          </Button>
          {reports?.map((r) => (
            <Card key={r.id}>
              <Label>
                {r.wedding_id} · {r.reason} · {r.status}
              </Label>
              {r.status === 'pending' && (
                <View style={s.wrap}>
                  {[true, false].map((remove) => (
                    <Button
                      key={String(remove)}
                      kind="secondary"
                      onPress={() => {
                        rpc('moderate_report', { i: r.id, remove_listing: remove })
                          .then(loadReports)
                          .catch((e) => setError(errorMessage(e)))
                      }}
                    >
                      {remove ? 'Remove listing' : 'Dismiss'}
                    </Button>
                  ))}
                </View>
              )}
            </Card>
          ))}
        </>
      )}
      <Label>
        <LinkText
          onPress={() => {
            onClose()
            router.push('/privacy')
          }}
        >
          Privacy policy
        </LinkText>{' '}
        ·{' '}
        <LinkText
          onPress={() => {
            onClose()
            router.push('/terms')
          }}
        >
          Terms
        </LinkText>
      </Label>
      <Button kind="danger" onPress={() => setConfirm(true)}>
        Delete account
      </Button>
      <Button
        kind="secondary"
        onPress={() => {
          onSignOut().catch((e) => setError(errorMessage(e)))
        }}
      >
        {t('Sign out')}
      </Button>
      {!!error && <Text style={s.error}>{error}</Text>}
      {confirm && (
        <ConfirmSheet
          title="Delete account and owned events?"
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            await rpc('delete_account')
            await onSignOut()
          }}
        />
      )}
    </Sheet>
  )
}
function LinkText({ children, onPress }: { children: React.ReactNode; onPress: () => void }) {
  return (
    <Text
      accessibilityRole="link"
      onPress={onPress}
      style={{ color: p.teal, textDecorationLine: 'underline' }}
    >
      {children}
    </Text>
  )
}
function NotificationSheet({
  user,
  onClose,
  t,
}: {
  user: SessionUser | null
  onClose: () => void
  t: (x: string) => string
}) {
  const [items, setItems] = useState<any[]>([])
  const [error, setError] = useState('')
  const load = () =>
    user
      ? rows<any>('notifications', ['user_id', user.id])
          .then(setItems)
          .catch((e) => setError(errorMessage(e)))
      : Promise.resolve()
  useEffect(() => {
    void load()
  }, [user?.id])
  return (
    <Sheet title={t('Notifications')} onClose={onClose}>
      {!items.length && <Empty text={t('No items yet')} />}
      {items.map((n) => (
        <Card key={n.id}>
          <Label>{n.template.replaceAll('_', ' ')}</Label>
          <Label>{new Date(n.created_at).toLocaleString()}</Label>
          {!n.read_at && (
            <Button
              kind="secondary"
              onPress={() => {
                rpc('read_notification', { i: n.id })
                  .then(load)
                  .catch((e) => setError(errorMessage(e)))
              }}
            >
              {t('Done')}
            </Button>
          )}
        </Card>
      ))}
      {!!error && <Text style={s.error}>{error}</Text>}
    </Sheet>
  )
}
const makeStyles = () => ({
  root: {
    flex: 1,
    minHeight: '100%' as const,
    width: '100%' as const,
    backgroundColor: p.paper,
    flexDirection: 'row' as const,
  },
  sidebar: {
    width: 244,
    backgroundColor: p.white,
    borderRightWidth: 1,
    borderColor: p.line,
    padding: 18,
    gap: 16,
  },
  brand: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, paddingVertical: 10 },
  mark: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: p.teal,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  brandText: { fontFamily: 'Fraunces_600SemiBold', fontSize: 31, color: p.ink },
  sideCaption: { fontSize: 11, letterSpacing: 2, color: p.muted },
  switcher: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 9, padding: 10,
    borderWidth: 1, borderColor: p.line, borderRadius: 10, backgroundColor: p.white },
  switcherIcon: { backgroundColor: p.soft, borderRadius: 8, padding: 8 },
  navItem: {
    minHeight: 46,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  navSelected: { backgroundColor: p.soft },
  navText: { fontFamily: 'Figtree_600SemiBold', fontSize: 15, color: p.muted },
  main: { flex: 1, minWidth: 0 },
  top: {
    minHeight: 68,
    paddingHorizontal: 20,
    backgroundColor: p.white,
    borderBottomWidth: 1,
    borderColor: p.line,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  crumb: { fontFamily: 'Figtree_600SemiBold', color: p.muted, fontSize: 15 },
  actions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  mobileBrand: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  mobileBrandText: { fontFamily: 'Fraunces_600SemiBold', fontSize: 24, color: p.ink },
  mobileNav: {
    flexGrow: 0,
    flexShrink: 0,
    maxWidth: '100%' as const,
    backgroundColor: p.white,
    borderBottomWidth: 1,
    borderColor: p.line,
  },
  tabBar: { flexDirection: 'row' as const, backgroundColor: p.white, borderTopWidth: 1, borderColor: p.line,
    paddingHorizontal: 8, paddingVertical: 8, gap: 4 },
  tabItem: { flex: 1, minHeight: 44, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 3 },
  tabText: { color: p.muted, fontFamily: 'Figtree_600SemiBold', fontSize: 11 },
  content: { padding: 20, gap: 18, width: '100%' as const, maxWidth: 1200, alignSelf: 'center' as const },
  heading: { gap: 5, paddingVertical: 4 },
  kicker: { fontSize: 11, letterSpacing: 2, fontFamily: 'Figtree_700Bold', color: p.teal },
  hero: {
    minHeight: 205,
    borderRadius: 12,
    overflow: 'hidden' as const,
    justifyContent: 'center' as const,
    backgroundColor: p.deep,
  },
  heroShade: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(25,45,33,.22)',
  },
  heroContent: { padding: 24, gap: 8 },
  heroTitle: { fontFamily: 'Fraunces_600SemiBold', fontSize: 38, color: '#fffdf8' },
  heroText: { fontFamily: 'Figtree_400Regular', fontSize: 17, color: '#e6efec' },
  stats: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 12 },
  metric: { flex: 1, minWidth: 125 },
  metricValue: { fontFamily: 'Fraunces_600SemiBold', fontSize: 32, color: p.ink },
  line: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: p.line,
  },
  initialAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: p.soft,
    alignItems: 'center' as const, justifyContent: 'center' as const },
  avatarText: { color: p.teal, fontFamily: 'Figtree_700Bold', fontSize: 12 },
  queueRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: p.line,
  },
  index: { fontFamily: 'Fraunces_600SemiBold', fontSize: 23, color: p.teal },
  toast: {
    position: 'absolute' as const,
    bottom: 16,
    left: 16,
    right: 16,
    backgroundColor: p.deep,
    borderRadius: 12,
    padding: 14,
  },
})
let styleCache = makeStyles()
let styleKey = p.paper
const styles = new Proxy(styleCache, {
  get(_target, key: keyof typeof styleCache) {
    if (styleKey !== p.paper) {
      styleCache = makeStyles()
      styleKey = p.paper
    }
    return styleCache[key]
  },
})
