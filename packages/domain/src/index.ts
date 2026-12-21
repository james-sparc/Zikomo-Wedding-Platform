export type Role = 'site_admin' | 'couple' | 'planner' | 'mc' | 'protocol' | 'chair' | 'treasurer' | 'usher' | 'vendor' | 'speaker' | 'sponsor' | 'host' | 'bride' | 'groom' | 'attendee'
export type Permission =
  'wedding' | 'team' | 'programme' | 'guests' | 'attendance' | 'queue' | 'checklist' | 'budget' | 'pledges'
export type Language = 'en' | 'ny' | 'sw' | 'fr'
export type Wedding = {
  id: string
  kind?: 'wedding' | 'event'
  event_type?: string
  owner_id: string | null
  names: string
  starts_at: string
  venue: string
  country: string
  region: string
  timezone: string
  language: Language
  currency: string
  cover_url: string | null
  visibility: 'public' | 'private'
  access_type: 'open' | 'invite'
  opens_at: string
  closes_at: string
  procession_at: string
  max_slots: number
  song_approval: boolean
  paused: boolean
  revision: number
}
export type Registration = {
  id: string
  wedding_id: string
  user_id: string | null
  name: string
  kind: 'individual' | 'group'
  people: number
  slot: number
  song: string
  song_link: string
  note: string
  song_approved: boolean
  status: 'queued' | 'calling' | 'done' | 'skipped' | 'cancelled'
  position: number
}
export type Guest = {
  id: string
  wedding_id: string
  name: string
  contact: string | null
  status: string
  plus_ones: number
  table_number: string | null
  qr_token: string
}
export type Slot = { slot: number; time: string; available: boolean }
export type Programme = {
  id: string
  title: string
  starts_at: string
  notes: string
  position: number
  visibility: 'public' | 'guest'
}
export type OutboxAction = {
  id: string
  wedding: string
  kind: 'queue' | 'attendance'
  action?: string
  data: Record<string, unknown>
  stamp: string
}

export const permissions: Record<Role, readonly Permission[]> = {
  site_admin: ['wedding', 'team', 'programme', 'guests', 'attendance', 'queue', 'checklist', 'budget', 'pledges'],
  planner: ['team', 'programme', 'guests', 'attendance', 'checklist', 'budget', 'pledges', 'queue'],
  host: ['queue', 'attendance'],
  speaker: [], sponsor: [], bride: [], groom: [], attendee: [],
  couple: ['wedding', 'team', 'programme', 'guests', 'attendance', 'queue', 'checklist', 'budget', 'pledges'],
  mc: ['queue', 'attendance'],
  protocol: ['queue', 'attendance', 'checklist'],
  chair: ['team', 'checklist', 'budget', 'pledges'],
  treasurer: ['budget', 'pledges'],
  usher: ['attendance'],
  vendor: ['checklist'],
}
export function can(roles: Role[], permission: Permission): boolean {
  return roles.some((role) => permissions[role]?.includes(permission))
}
export function activeQueue(entries: Registration[]): Registration[] {
  return entries
    .filter((r) => r.status === 'calling' || r.status === 'queued')
    .sort(
      (a, b) =>
        Number(b.status === 'calling') - Number(a.status === 'calling') ||
        a.position - b.position ||
        a.id.localeCompare(b.id),
    )
}
export function optimisticQueue(
  entries: Registration[],
  action: string,
  data: Record<string, unknown>,
): Registration[] {
  if (action === 'walkin' && data.id)
    return [
      ...entries,
      {
        id: String(data.id),
        wedding_id: String(data.wedding_id || ''),
        user_id: null,
        name: String(data.name || ''),
        kind: 'individual',
        people: 1,
        slot: -1,
        song: String(data.song || ''),
        song_link: '',
        note: '',
        song_approved: true,
        status: 'queued',
        position: Math.max(-1, ...entries.map((r) => r.position)) + 1,
      },
    ]
  if (action === 'restore')
    return entries.map((r) =>
      r.id === data.id
        ? { ...r, status: 'queued', position: Math.max(-1, ...entries.map((x) => x.position)) + 1 }
        : r,
    )
  const queue = activeQueue(entries)
  const first = queue[0]
  if (!first) return entries
  if (['done', 'skip', 'call'].includes(action)) {
    return entries.map((r) =>
      r.id === first.id
        ? { ...r, status: action === 'done' ? 'done' : action === 'skip' ? 'skipped' : 'calling' }
        : r,
    )
  }
  if (action === 'approve' || action === 'song')
    return entries.map((r) =>
      r.id === data.id
        ? {
            ...r,
            song_approved: true,
            song: String(data.song ?? r.song),
            song_link: String(data.song_link ?? r.song_link),
          }
        : r,
    )
  if (action === 'move') {
    const i = queue.findIndex((r) => r.id === data.id)
    const other = queue[i + (data.direction === 'up' ? -1 : 1)]
    const target = queue[i]
    if (!target || !other || target.status !== 'queued' || other.status !== 'queued') return entries
    return entries.map((r) =>
      r.id === target.id
        ? { ...r, position: other.position }
        : r.id === other.id
          ? { ...r, position: target.position }
          : r,
    )
  }
  return entries
}
export function duplicateSong(entries: Registration[], title: string, exclude?: string): boolean {
  const normalized = title.trim().toLocaleLowerCase()
  return (
    !!normalized &&
    entries.some(
      (r) => r.id !== exclude && r.status !== 'cancelled' && r.song.trim().toLocaleLowerCase() === normalized,
    )
  )
}
export function formatTime(value: string, zone: string, locale = 'en'): string {
  return new Intl.DateTimeFormat(locale === 'ny' ? 'en-MW' : locale, {
    timeZone: zone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}
export function formatDate(value: string, zone: string, locale = 'en'): string {
  return new Intl.DateTimeFormat(locale === 'ny' ? 'en-MW' : locale, {
    timeZone: zone,
    dateStyle: 'long',
  }).format(new Date(value))
}
export function money(value: number, currency: string, locale = 'en'): string {
  const code = typeof currency === 'string' && /^[A-Z]{3}$/.test(currency) ? currency : 'MWK'
  return new Intl.NumberFormat(locale === 'ny' ? 'en-MW' : locale, {
    style: 'currency',
    currency: code,
  }).format(value)
}
export function validateContacts(
  items: { name: string; contact?: string }[],
  existing: string[] = [],
): string[] {
  const seen = new Set(existing.map((x) => x.trim().toLowerCase()).filter(Boolean))
  const errors: string[] = []
  items.forEach((item, i) => {
    if (!item.name.trim()) errors.push(`Row ${i + 1}: name required`)
    const contact = item.contact?.trim().toLowerCase()
    if (contact && seen.has(contact)) errors.push(`Row ${i + 1}: duplicate contact`)
    if (contact) seen.add(contact)
  })
  return errors
}
export function zonedInstant(input: string, zone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(input.trim())
  if (!match) throw new Error('Use YYYY-MM-DD HH:mm')
  const [, y, m, d, h, min] = match.map(Number)
  const wanted = Date.UTC(y, m - 1, d, h, min)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const wall = (ms: number) => {
    const p = Object.fromEntries(parts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute)
  }
  let candidate = wanted
  for (let i = 0; i < 4; i++) candidate += wanted - wall(candidate)
  if (wall(candidate) !== wanted) throw new Error('Invalid local time in this time zone')
  return new Date(candidate).toISOString()
}
export function parseCsv(
  text: string,
): { name: string; contact?: string; plus_ones?: number; table_number?: string }[] {
  const records: string[][] = []
  let row: string[] = [],
    cell = '',
    quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (c === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      if (row.some((v) => v.trim())) records.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (quoted) throw new Error('Unclosed CSV quote')
  row.push(cell)
  if (row.some((v) => v.trim())) records.push(row)
  const header = (records.shift() ?? []).map((x) =>
    x
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase(),
  )
  const n = header.indexOf('name')
  if (n < 0) throw new Error('CSV requires a name column')
  return records.map((r) => ({
    name: r[n]?.trim() || '',
    contact: r[header.indexOf('contact')]?.trim(),
    plus_ones: Number(r[header.indexOf('plus_ones')] || 0),
    table_number: r[header.indexOf('table_number')]?.trim(),
  }))
}
