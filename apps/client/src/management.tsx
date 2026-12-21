import React, { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { can, permissions, formatTime, money, parseCsv, validateContacts, zonedInstant } from '@gather/domain'
import { errorMessage, manage, rpc } from './api'
import type { Bundle } from './workspace-data'
import { Button, Card, Empty, Form, Label, Sheet, Title, palette, s, type Field } from './ui'
import { ConfirmSheet, InviteSheet, QR } from './flows'
import { useChallenge } from './challenge'

type Editor = {
  action: string
  title: string
  fields: Field[]
  initial?: Record<string, any>
  transform?: (v: Record<string, any>) => Record<string, any>
}
const field = (
  key: string,
  label: string,
  type: Field['type'] = 'text',
  required = true,
  options?: string[],
): Field => ({ key, label, type, required, options })
const guestFields = [
  field('name', 'Name'),
  field('contact', 'Contact', 'text', false),
  field('status', 'Status', 'select', true, ['invited', 'confirmed', 'declined', 'attended']),
  field('plus_ones', 'People', 'number', false),
  field('table_number', 'Table', 'text', false),
]
export function Management({
  page,
  b,
  refresh,
  t,
}: {
  page: string
  b: Bundle
  refresh: () => Promise<unknown>
  t: (x: string) => string
}) {
  const [editor, setEditor] = useState<Editor | null>(null)
  const [confirm, setConfirm] = useState<{ action: string; id: string } | null>(null)
  const [invite, setInvite] = useState(false)
  const [guestQr, setGuestQr] = useState<{ name: string; token: string } | null>(null)
  const [error, setError] = useState('')
  const challenge = useChallenge()
  const w = b.wedding
  const [people, setPeople] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    if (page === 'Checklist') void rpc<{ id: string; name: string }[]>('event_people', { w: w.id })
      .then(setPeople).catch((e) => setError(errorMessage(e)))
  }, [page, w.id])
  const roleLabels: Record<string, string> = {
    couple: 'Event owner', planner: 'Planner', mc: 'MC', protocol: 'Protocol', chair: 'Planning lead',
    treasurer: 'Treasurer', usher: 'Check-in staff', vendor: 'Vendor', speaker: 'Speaker', sponsor: 'Sponsor',
    host: 'Host', bride: 'Bride', groom: 'Groom', attendee: 'Attendee',
  }
  const assignable = ['planner','mc','host','speaker','sponsor','bride','groom','attendee','protocol','chair','treasurer','usher','vendor']
    .filter((r) => permissions[r as keyof typeof permissions].every((permission) => can(b.roles, permission)))
  const roleField = (): Field => ({ ...field('role', 'Role', 'select', true, assignable), optionLabels: roleLabels })
  const personField: Field = { ...field('person', 'Assign to', 'select', true, ['unassigned', ...people.map((p) => p.id)]),
    optionLabels: { unassigned: 'Unassigned', ...Object.fromEntries(people.map((p) => [p.id, p.name || p.id])) } }
  const edit = (
    action: string,
    title: string,
    fields: Field[],
    initial?: Record<string, any>,
    transform?: Editor['transform'],
  ) => setEditor({ action, title, fields, initial, transform })
  const remove = (action: string, id: string) => setConfirm({ action, id })
  async function change(action: string, data: Record<string, unknown>) {
    try {
      await manage(w.id, action, data)
      await refresh()
      setError('')
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  async function importCsv() {
    setError('')
    try {
      const file = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', 'application/vnd.ms-excel'],
        copyToCacheDirectory: true,
      })
      if (file.canceled) return
      const asset = file.assets[0]
      const text = asset.file ? await asset.file.text() : await new File(asset.uri).text()
      const items = parseCsv(text)
      const errors = validateContacts(
        items,
        b.guests.map((g) => g.contact || ''),
      )
      if (
        items.some((g) => (g.plus_ones ?? 0) < 0 || (g.plus_ones ?? 0) > 20 || !Number.isInteger(g.plus_ones))
      )
        errors.push('Invalid plus_ones')
      if (errors.length) throw new Error(errors.join('\n'))
      if (items.length > 1000) throw new Error('Import at most 1,000 guests at a time')
      if (!items.length) throw new Error('CSV is empty')
      await manage(w.id, 'guest.add', { items })
      await refresh()
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  const row = (
    id: string,
    name: string,
    detail: string,
    editFn?: () => void,
    removeFn?: () => void,
    extra?: React.ReactNode,
  ) => (
    <View key={id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: palette.line, gap: 8 }}>
      <Text style={s.fieldLabel}>{name}</Text>
      {!!detail && <Label>{detail}</Label>}
      <View style={s.wrap}>
        {editFn && (
          <Button kind="secondary" onPress={editFn}>
            {t('Edit')}
          </Button>
        )}
        {removeFn && (
          <Button kind="plain" onPress={removeFn}>
            {t('Remove')}
          </Button>
        )}
        {extra}
      </View>
    </View>
  )
  let content: React.ReactNode = null
  if (page === 'Guests')
    content = (
      <>
        <View style={s.wrap}>
          <Button
            icon="person-add-outline"
            onPress={() => edit('guest.add', 'Add guest', guestFields, { status: 'invited', plus_ones: '0' })}
          >
            {t('Add')}
          </Button>
          <Button kind="secondary" onPress={() => void importCsv()}>
            Import CSV
          </Button>
        </View>
        {b.guests.map((g) => {
          return row(
            g.id,
            g.name,
            [g.status, g.table_number ? 'Table ' + g.table_number : '', g.contact]
              .filter(Boolean)
              .join(' · '),
            () => edit('guest.update', 'Edit guest', guestFields, { ...g, plus_ones: String(g.plus_ones) }),
            () => remove('guest.remove', g.id),
            <Button kind="plain" onPress={() => setGuestQr({ name: g.name, token: g.qr_token })}>
              QR
            </Button>,
          )
        })}
        {!!b.requests.length && <Title>{t('Request access')}</Title>}
        {b.requests
          .filter((r) => r.status === 'pending')
          .map((r) =>
            row(
              r.id,
              r.user_id,
              'Pending',
              undefined,
              undefined,
              <>
                <Button onPress={() => void change('request.approve', { id: r.id })}>{t('Approve')}</Button>
                <Button kind="secondary" onPress={() => void change('request.reject', { id: r.id })}>
                  {t('Reject')}
                </Button>
              </>,
            ),
          )}
      </>
    )
  if (page === 'Programme') {
    const fields = [
      field('title', 'Title'),
      field('time', 'Date and time'),
      field('notes', 'Note', 'multiline', false),
      field('position', 'Order', 'number'),
      field('visibility', 'Visibility', 'select', true, ['public', 'guest']),
    ]
    const transform = (v: Record<string, any>) => ({ ...v, starts_at: zonedInstant(v.time, w.timezone) })
    const local = (iso: string) =>
      new Intl.DateTimeFormat('sv-SE', {
        timeZone: w.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date(iso))
    content = (
      <>
        <Button
          onPress={() =>
            edit(
              'programme.save',
              'Add programme item',
              fields,
              { visibility: 'public', position: String(b.programme.length) },
              transform,
            )
          }
        >
          {t('Add')}
        </Button>
        {[...b.programme]
          .sort((a, c) => a.position - c.position)
          .map((p) =>
            row(
              p.id,
              p.title,
              formatTime(p.starts_at, w.timezone) + ' · ' + p.visibility,
              () =>
                edit(
                  'programme.save',
                  'Edit programme',
                  fields,
                  { ...p, time: local(p.starts_at) },
                  transform,
                ),
              () => remove('programme.remove', p.id),
            ),
          )}
      </>
    )
  }
  if (page === 'Team')
    content = (
      <>
        <View style={s.wrap}>
          <Button
            onPress={() =>
              edit(
                'invite',
                'Invite',
                [
                  field('contact', 'Contact'),
                  roleField(),
                ],
                { role: assignable[0] },
              )
            }
          >
            {t('Invite')}
          </Button>
          {b.roles.includes('couple') && (
            <Button kind="secondary" onPress={() => setInvite(true)}>
              Invitation & QR
            </Button>
          )}
        </View>
        {b.memberships.map((m) =>
          row(
            m.user_id + m.role,
            m.name || m.user_id,
            roleLabels[m.role] ?? m.role,
            undefined,
            m.role === 'couple' ? undefined : () => remove('role.remove', m.user_id),
            m.role === 'couple' ? null : (
              <Button
                kind="secondary"
                onPress={() =>
                  edit(
                    'role.change',
                    'Change role',
                    [
                      roleField(),
                    ],
                    { id: m.user_id, old_role: m.role, role: m.role },
                  )
                }
              >
                {t('Role')}
              </Button>
            ),
          ),
        )}
        {b.invitations.map((i) =>
          row(
            i.id,
            i.contact,
            (roleLabels[i.role] ?? i.role) + ' · ' + i.status,
            undefined,
            i.status === 'pending' ? () => remove('invite.cancel', i.id) : undefined,
          ),
        )}
        <Label>
          {
            'MC · queue and attendance | Protocol · queue, attendance and checklist | Chair · team, checklist, budget and pledges | Treasurer · budget and pledges | Usher · attendance | Vendor · checklist'
          }
        </Label>
      </>
    )
  if (page === 'Checklist')
    content = (
      <>
        <Button
          onPress={() =>
            edit('task.save', 'Add task', [
              field('title', 'Title'),
              field('due_at', 'Due date', 'text', false),
            ])
          }
        >
          {t('Add')}
        </Button>
        {b.tasks.map((x) =>
          row(
            x.id,
            x.title,
            x.done ? t('Done') : '',
            () =>
              edit(
                'task.save',
                'Edit task',
                [field('title', 'Title'), field('done', 'Done', 'toggle', false)],
                x,
              ),
            () => remove('task.remove', x.id),
            <View style={{ gap: 6 }}>
            <Button kind="secondary" onPress={() => edit('task.assign', 'Assign task', [personField], { id: x.id, person: x.assigned_to || 'unassigned' })}>Assign</Button>
            <Button kind="secondary" onPress={() => void change('task.save', { id: x.id, done: !x.done })}>
              {x.done ? t('Undo') : t('Done')}
            </Button></View>,
          ),
        )}
      </>
    )
  if (page === 'Budget') {
    const paid = b.payments.reduce((n, p) => n + Number(p.amount), 0),
      planned = b.budget.reduce((n, p) => n + Number(p.planned), 0)
    const fields = [field('title', 'Title'), field('planned', 'Planned', 'number')]
    content = (
      <>
        <Label>
          {t('Planned')} {money(planned, w.currency)} · {t('Paid')} {money(paid, w.currency)}
        </Label>
        {paid > planned && <Text style={s.error}>Budget exceeded</Text>}
        <Button onPress={() => edit('budget.save', 'Add budget item', fields)}>{t('Add')}</Button>
        {b.budget.map((x) => {
          const actual = b.payments
            .filter((p) => p.budget_id === x.id)
            .reduce((n, p) => n + Number(p.amount), 0)
          return row(
            x.id,
            x.title,
            money(actual, w.currency) + ' / ' + money(Number(x.planned), w.currency),
            () => edit('budget.save', 'Edit budget', fields, x),
            () => remove('budget.remove', x.id),
            <Button
              kind="secondary"
              onPress={() =>
                edit('payment.add', 'Payment', [field('amount', 'Payment', 'number')], { id: x.id })
              }
            >
              {t('Payment')}
            </Button>,
          )
        })}
      </>
    )
  }
  if (page === 'Pledges') {
    const fields = [
      field('name', 'Name'),
      field('pledged', 'Pledged', 'number'),
      field('received', 'Received', 'number'),
    ]
    content = (
      <>
        <Button onPress={() => edit('pledge.save', 'Add pledge', fields, { received: '0' })}>
          {t('Add')}
        </Button>
        {b.pledges.map((x) =>
          row(
            x.id,
            x.name,
            money(Number(x.received), w.currency) + ' / ' + money(Number(x.pledged), w.currency),
            () => edit('pledge.save', 'Edit pledge', fields, x),
            () => remove('pledge.remove', x.id),
          ),
        )}
      </>
    )
  }
  if (page === 'Settings')
    content = (
      <>
        <Button
          onPress={() =>
            edit(
              'wedding.update',
              'Event settings',
              [
                field('names', 'Name'),
                field('visibility', 'Visibility', 'select', true, ['private', 'public']),
                field('access_type', 'Access', 'select', true, ['open', 'invite']),
                ...(w.kind !== 'event' ? [field('song_approval', 'Song approval', 'toggle', false)] : []),
                field('retention_days', 'Guest data retention days', 'number'),
              ],
              w,
            )
          }
        >
          {t('Edit')}
        </Button>
        <Button kind="secondary" onPress={() => setInvite(true)}>
          Invitation & QR
        </Button>
      </>
    )
  return (
    <Card>
      {content ?? <Empty text={t('No items yet')} />}
      {!!error && <Text style={s.error}>{error}</Text>}
      {editor && (
        <Sheet title={t(editor.title)} onClose={() => setEditor(null)}>
          <Form
            fields={editor.fields}
            initial={editor.initial}
            translate={t}
            submit={async (v) => {
              const ticket = editor.action === 'invite' ? await challenge.request('invite') : undefined
              if (editor.action === 'task.assign') await rpc('assign_task', { w: w.id, task_id: editor.initial?.id, person: v.person === 'unassigned' ? null : v.person })
              else await manage(w.id, editor.action, { ...(editor.transform ? editor.transform(v) : v), ticket })
              setEditor(null)
              await refresh()
            }}
          />
          {challenge.challenge}
        </Sheet>
      )}
      {confirm && (
        <ConfirmSheet
          title={t('Remove')}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await manage(w.id, confirm.action, { id: confirm.id })
            await refresh()
          }}
        />
      )}
      {invite && <InviteSheet w={w} onClose={() => setInvite(false)} />}
      {guestQr && (
        <Sheet title={guestQr.name} onClose={() => setGuestQr(null)}>
          <View style={{ alignItems: 'center' }}>
            <QR value={guestQr.token} />
          </View>
        </Sheet>
      )}
    </Card>
  )
}
