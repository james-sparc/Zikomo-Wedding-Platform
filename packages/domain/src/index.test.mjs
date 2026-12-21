import test from 'node:test'
import assert from 'node:assert/strict'
import {
  activeQueue,
  can,
  duplicateSong,
  optimisticQueue,
  validateContacts,
  parseCsv,
  zonedInstant,
  formatDate,
  formatTime,
  money,
  permissions,
} from './index.ts'
const entry = (id, position, status = 'queued') => ({
  id,
  position,
  status,
  song: 'Song',
  song_link: '',
  song_approved: false,
})
test('permissions are scoped to supplied roles', () => {
  assert.equal(can(['usher'], 'attendance'), true)
  assert.equal(can(['usher'], 'budget'), false)
  assert.equal(can(['vendor', 'treasurer'], 'budget'), true)
  assert.equal(can(['planner'], 'team'), true)
  assert.equal(can(['planner'], 'wedding'), false)
  assert.equal(can(['host'], 'attendance'), true)
  assert.equal(can(['speaker', 'sponsor', 'attendee'], 'budget'), false)
  assert.equal(can(['site_admin'], 'wedding'), true)
})
test('queue prioritizes calling and handles reorder and skip', () => {
  const entries = [entry('a', 0), entry('b', 1, 'calling'), entry('c', 2)]
  assert.deepEqual(
    activeQueue(entries).map((x) => x.id),
    ['b', 'a', 'c'],
  )
  assert.equal(optimisticQueue(entries, 'skip', {})[1].status, 'skipped')
  assert.deepEqual(
    activeQueue(optimisticQueue(entries, 'move', { id: 'c', direction: 'up' })).map((x) => x.id),
    ['b', 'c', 'a'],
  )
})
test('duplicate songs and CSV contacts normalize input', () => {
  assert.equal(duplicateSong([entry('a', 0)], ' song '), true)
  assert.equal(duplicateSong([entry('a', 0)], ' song ', 'a'), false)
  assert.equal(
    validateContacts([{ name: 'A', contact: ' X ' }, { name: 'B', contact: 'x' }, { name: '' }]).length,
    2,
  )
})
test('CSV handles quoted names, embedded newlines and rejects invalid headers', () => {
  assert.deepEqual(parseCsv('name,contact,plus_ones,table_number\r\n"Mr, Mrs",a@example.test,2,4\r\n'), [
    { name: 'Mr, Mrs', contact: 'a@example.test', plus_ones: 2, table_number: '4' },
  ])
  assert.equal(parseCsv('name\n"First\nSecond"')[0].name, 'First\nSecond')
  assert.throws(() => parseCsv('email\na@example.test'), /name column/)
  assert.throws(() => parseCsv('name\n"unfinished'), /Unclosed/)
})
test('local wedding times use the wedding timezone', () => {
  assert.equal(zonedInstant('2030-01-01 14:30', 'Africa/Blantyre'), '2030-01-01T12:30:00.000Z')
  assert.equal(zonedInstant('2030-01-01 14:30', 'Europe/Paris'), '2030-01-01T13:30:00.000Z')
  assert.throws(() => zonedInstant('2030-03-31 02:30', 'Europe/Paris'), /Invalid local time/)
  assert.throws(() => zonedInstant('tomorrow', 'Africa/Blantyre'), /YYYY-MM-DD/)
  assert.match(formatDate('2030-01-01T12:30:00Z', 'Africa/Blantyre'), /2030/)
  assert.ok(formatTime('2030-01-01T12:30:00Z', 'Africa/Blantyre'))
  assert.ok(money(100, 'MWK').includes('100'))
})
test('queue controls preserve unrelated entries and restore skipped groups', () => {
  const entries = [entry('a', 0), entry('b', 1, 'skipped')]
  assert.equal(optimisticQueue(entries, 'call', {})[0].status, 'calling')
  assert.equal(optimisticQueue(entries, 'done', {})[0].status, 'done')
  assert.equal(optimisticQueue(entries, 'approve', { id: 'a' })[0].song_approved, true)
  assert.equal(optimisticQueue(entries, 'song', { id: 'a', song: 'New' })[0].song, 'New')
  assert.deepEqual(
    activeQueue(optimisticQueue(entries, 'restore', { id: 'b' })).map((r) => r.id),
    ['a', 'b'],
  )
  assert.equal(optimisticQueue(entries, 'walkin', { id: 'c', name: 'Walk in' }).at(-1).name, 'Walk in')
  assert.deepEqual(optimisticQueue(entries, 'move', { id: 'missing', direction: 'up' }), entries)
})
test('every role grants only its declared permissions', () => {
  const all = [
    'wedding',
    'team',
    'programme',
    'guests',
    'attendance',
    'queue',
    'checklist',
    'budget',
    'pledges',
  ]
  for (const [role, allowed] of Object.entries(permissions)) {
    for (const permission of all)
      assert.equal(can([role], permission), allowed.includes(permission), role + ' ' + permission)
  }
  assert.equal(can([], 'queue'), false)
})
