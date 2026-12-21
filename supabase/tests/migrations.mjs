import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const db = new PGlite({ extensions: { pgcrypto } })
try {
  await db.exec(`
    create schema auth;
    create schema extensions;
    create schema storage;
    create role anon;
    create role authenticated;
    create role service_role;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    create table auth.users(id uuid primary key, email text, phone text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
    $$;
    grant usage on schema auth,extensions,public to anon,authenticated;
  `)
  for (const file of (await readdir(new URL('../migrations/', import.meta.url))).sort()) {
    const sql = await readFile(new URL('../migrations/' + file, import.meta.url), 'utf8')
    // Logical replication is provided by Supabase, not the embedded test engine.
    try {
      await db.exec(sql.replace(/^alter publication supabase_realtime.*$/gm, ''))
    } catch (e) {
      throw new Error(file + ': ' + e.message, { cause: e })
    }
  }
  const owner = '11111111-1111-4111-8111-111111111111'
  const guest = '22222222-2222-4222-8222-222222222222'
  await db.exec(`insert into auth.users values ('${owner}','owner@example.test',null,'{"name":"Owner"}'),
    ('${guest}','guest@example.test',null,'{"name":"Guest"}');`)
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`)
  const created = await db.query(`select create_wedding($1::jsonb) as id`, [
    JSON.stringify({
      names: 'Test wedding',
      starts_at: '2030-01-01T12:00:00Z',
      venue: 'Hall',
      country: 'Malawi',
      region: 'Central',
      timezone: 'Africa/Blantyre',
      visibility: 'private',
      access_type: 'open',
      opens_at: '2020-01-01T00:00:00Z',
      closes_at: '2040-01-01T00:00:00Z',
      procession_at: '2030-01-01T14:00:00Z',
      max_slots: 10,
    }),
  ])
  const w = created.rows[0].id
  const code = (await db.query('select wedding_code($1) as code', [w])).rows[0].code
  await db.exec(`select set_config('request.jwt.claim.sub','${guest}',false);`)
  assert.equal((await db.query('select count(*)::int as n from weddings where id=$1', [w])).rows[0].n, 0)
  assert.equal((await db.query('select lookup_wedding($1) as w', [code])).rows[0].w.id, w)
  await assert.rejects(
    () => db.query('select queue_action($1,gen_random_uuid(),$2,$3::jsonb)', [w, 'pause', '{}']),
    /Permission denied/,
  )
  await db.query('select join_wedding($1)', [code])
  assert.equal((await db.query('select count(*)::int as n from weddings where id=$1', [w])).rows[0].n, 1)
  const data = JSON.stringify({
    name: 'Guest',
    kind: 'individual',
    people: 1,
    slot: 0,
    consent: true,
    song: 'Song',
  })
  const registration = (await db.query('select register_slot($1,$2,$3::jsonb) as r', [w, code, data])).rows[0]
    .r
  await db.exec("set role anon; select set_config('request.jwt.claim.sub','',false)")
  const anonymous = (
    await db.query('select register_slot($1,$2,$3::jsonb) as r', [
      w,
      code,
      JSON.stringify({ name: 'Anonymous', kind: 'individual', people: 1, slot: 1, consent: true }),
    ])
  ).rows[0].r
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${guest}',false)`)
  await assert.rejects(
    () => db.query('select register_slot($1,$2,$3::jsonb,$4,null)', [w, code, data, anonymous.id]),
    /Invalid registration access/,
  )
  assert.ok(registration.id)
  assert.equal(
    (await db.query('select registration_receipt($1,$2,$3) as r', [w, anonymous.id, anonymous.token])).rows[0]
      .r.name,
    'Anonymous',
  )
  await assert.rejects(
    () => db.query('select registration_receipt($1,$2,$3)', [w, anonymous.id, 'wrong']),
    /Invalid registration access/,
  )
  await assert.rejects(
    () => db.query('select register_slot($1,$2,$3::jsonb)', [w, code, data]),
    /already reserved/,
  )
  await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false);`)
  const queue = await db.query('select id from registrations where wedding_id=$1', [w])
  await db.query('select queue_action($1,gen_random_uuid(),$2,$3::jsonb)', [
    w,
    'call',
    JSON.stringify({ id: queue.rows[0].id }),
  ])
  assert.equal(
    (await db.query('select status from registrations where wedding_id=$1', [w])).rows[0].status,
    'calling',
  )
  const event = '33333333-3333-4333-8333-333333333333'
  const rev = (await db.query('select queue_action($1,$2,$3,$4::jsonb) as rev', [w, event, 'pause', '{}']))
    .rows[0].rev
  assert.equal(
    (await db.query('select queue_action($1,$2,$3,$4::jsonb) as rev', [w, event, 'pause', '{}'])).rows[0].rev,
    rev,
  )
  await assert.rejects(
    () =>
      db.query('select queue_action($1,gen_random_uuid(),$2,$3::jsonb)', [
        w,
        'done',
        JSON.stringify({ id: anonymous.id }),
      ]),
    /Queue changed/,
  )
  const guestId = (
    await db.query('select manage($1,$2,$3::jsonb) as r', [
      w,
      'guest.add',
      JSON.stringify({ name: 'Arriving guest' }),
    ])
  ).rows[0].r.id
  await db.query("select check_in($1,$2,true,'2030-01-01T12:00:00Z',gen_random_uuid())", [w, guestId])
  await db.query("select check_in($1,$2,false,'2030-01-01T11:00:00Z',gen_random_uuid())", [w, guestId])
  assert.ok(
    (await db.query('select checked_at from attendance where guest_id=$1', [guestId])).rows[0].checked_at,
  )
  await db.exec('reset role')
  const rolePermissions = {
    mc: ['queue', 'attendance'],
    protocol: ['queue', 'attendance', 'checklist'],
    chair: ['team', 'checklist', 'budget', 'pledges'],
    treasurer: ['budget', 'pledges'],
    usher: ['attendance'],
    vendor: ['checklist'],
  }
  const perms = [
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
  for (const [role, allowed] of Object.entries(rolePermissions)) {
    const uid = (
      await db.query(
        'insert into auth.users(id,raw_user_meta_data) values(gen_random_uuid(),$1::jsonb) returning id',
        [JSON.stringify({ name: role })],
      )
    ).rows[0].id
    await db.query('insert into memberships values($1,$2,$3)', [w, uid, role])
    await db.exec('set role authenticated')
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid])
    for (const permission of perms) {
      assert.equal(
        (await db.query('select can($1,$2) as allowed', [w, permission])).rows[0].allowed,
        allowed.includes(permission),
        role + ' ' + permission,
      )
    }
    await db.exec('reset role')
  }
  await db.exec("set role anon; select set_config('request.jwt.claim.sub','',false)")
  await assert.rejects(() => db.query('select * from guests'), /permission denied/)
  await assert.rejects(() => db.query('select schedule_reminders()'), /permission denied/)
  await db.exec('reset role; update security_settings set challenges_enabled=true')
  const ticket = (await db.query("select issue_challenge('lookup','test-client') as token")).rows[0].token
  await db.exec('set role anon')
  await assert.rejects(() => db.query('select lookup_wedding($1)', [code]), /Human verification required/)
  assert.equal((await db.query('select lookup_wedding($1,$2) as w', [code, ticket])).rows[0].w.id, w)
  await assert.rejects(
    () => db.query('select lookup_wedding($1,$2)', [code, ticket]),
    /Human verification expired/,
  )
  await db.exec("reset role; update security_settings set challenges_enabled=false")
  {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false)`)
  const event = (await db.query('select create_event($1::jsonb) as id', [JSON.stringify({
    names: 'Conference', event_type: 'conference', starts_at: '2030-01-01T12:00:00Z', venue: 'Hall',
    country: 'Malawi', region: 'Central', timezone: 'Africa/Blantyre',
    visibility: 'public', access_type: 'open',
  })])).rows[0].id
  assert.equal((await db.query('select event_type,kind from weddings where id=$1', [event])).rows[0].event_type, 'conference')
  await assert.rejects(() => db.query('select create_event($1::jsonb)', [JSON.stringify({ event_type: 'invalid' })]), /Invalid event type/)
  const weddingType = (await db.query('select create_event($1::jsonb) as id', [JSON.stringify({
    names: 'Wedding event', event_type: 'wedding', starts_at: '2030-01-01T12:00:00Z', venue: 'Hall',
    country: 'Malawi', region: 'Central', timezone: 'Africa/Blantyre',
  })])).rows[0].id
  assert.deepEqual((await db.query('select kind,event_type from weddings where id=$1', [weddingType])).rows[0],
    { kind: 'wedding', event_type: 'wedding' })
  await db.query('select room_manage($1,$2)', [event, 'Hall A'])
  const room = (await db.query('select room_list($1) as rooms', [event])).rows[0].rooms[0]
  assert.ok(room.token)
  await db.exec("reset role; set role anon; select set_config('request.jwt.claim.sub','',false)")
  const anonymous = (await db.query('select register_event_guest($1,$2) as r', [event, 'Visitor'])).rows[0].r
  await assert.rejects(() => db.query('select room_staff_check_in($1,$2,$3)', [event, room.id, anonymous.guest_token]), /permission denied/i)
  const self = (await db.query('select room_self_check_in($1,$2) as r', [room.token, anonymous.guest_token])).rows[0].r
  assert.equal(self.name, 'Visitor')
  assert.equal(self.already_present, false)
  assert.equal((await db.query('select room_self_check_in($1,$2) as r', [room.token, anonymous.guest_token])).rows[0].r.already_present, true)
  await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub','${guest}',false)`)
  await db.query('select join_public($1)', [event])
  const guestRooms = (await db.query('select room_list($1) as rooms', [event])).rows[0].rooms
  assert.equal(guestRooms[0].token, null)
  assert.equal((await db.query('select room_self_check_in($1) as r', [room.token])).rows[0].r.already_present, false)
  await assert.rejects(() => db.query('select room_manage($1,$2)', [event, 'Hall B']), /Permission denied/)
  await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false)`)
  assert.equal((await db.query('select room_staff_check_in($1,$2,$3) as r', [event, room.id, anonymous.guest_token])).rows[0].r.already_present, true)
  assert.equal((await db.query('select count(*)::int as n from room_attendance where wedding_id=$1', [event])).rows[0].n, 2)
  assert.equal((await db.query('select count(*)::int as n from guests where wedding_id=$1 and status=$2', [event, 'attended'])).rows[0].n, 2)
  const report = (await db.query('select workspace_report($1,7) as r', [event])).rows[0].r
  assert.equal(report.summary.guests, 2)
  assert.equal(report.summary.arrivals, 2)
  assert.equal(report.summary.rooms, 1)
  assert.ok(report.series.some((r) => r.primary === 2 && r.secondary === 2))
  await assert.rejects(() => db.query('select workspace_report($1,8)', [event]), /Invalid report period/)
  await assert.rejects(() => db.query('select platform_report(7)'), /Permission denied/)
  await assert.rejects(() => db.query('select report_data($1,7,false)', [event]), /permission denied/i)
  const records = (await db.query("select * from workspace_activity($1,'record','guests.created')", [event])).rows
  assert.ok(records.length >= 2)
  assert.ok(records.every((r) => !JSON.stringify(r.details).includes(anonymous.guest_token)))
  await db.exec(`select set_config('request.jwt.claim.sub','${guest}',false)`)
  await assert.rejects(() => db.query('select * from workspace_activity($1)', [event]), /Permission denied/)
  await assert.rejects(() => db.query('select workspace_report($1,7)', [event]), /Permission denied/)
  await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false)`)
  await db.exec('reset role')
  await db.query("insert into tasks(wedding_id,title) select $1,'Private task '||n from generate_series(1,55) n", [event])
  await db.exec('set role authenticated')
  const first = (await db.query("select id,actor,action,details,source,created_at::text as created_at from workspace_activity($1,'record','tasks.created')", [event])).rows
  assert.equal(first.length, 50)
  assert.ok(first.every((r) => !JSON.stringify(r.details).includes('Private task')))
  const last = first[first.length - 1]
  const second = (await db.query("select * from workspace_activity($1,'record','tasks.created',$2,$3)", [event, last.created_at, last.id])).rows
  assert.equal(second.length, 5)
  assert.equal(new Set([...first, ...second].map((r) => r.id)).size, 55)
  await assert.rejects(() => db.query("select audit_action($1,'forged')", [event]), /permission denied/i)
  await assert.rejects(() => db.query('select * from platform_activity()'), /Permission denied/)
  await db.exec('reset role')
  await db.query("insert into memberships(wedding_id,user_id,role) values($1,$2,'chair')", [event, guest])
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${guest}',false)`)
  assert.equal((await db.query("select can_assign_role($1,'planner') as ok", [event])).rows[0].ok, false)
  await assert.rejects(() => db.query("select manage($1,'invite',$2::jsonb)", [event, JSON.stringify({ role: 'planner', contact: 'x@example.test' })]), /Permission denied/)
  await assert.rejects(() => db.query('select admin_directory()'), /Permission denied/)
  await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false)`)
  const task = (await db.query("select manage($1,'task.save',$2::jsonb) as r", [event, JSON.stringify({ title: 'Prepare slides' })])).rows[0].r.id
  await db.query('select assign_task($1,$2,$3)', [event, task, guest])
  await db.exec(`select set_config('request.jwt.claim.sub','${guest}',false)`)
  await db.query('select set_my_task_done($1,$2,true)', [event, task])
  assert.equal((await db.query('select done from tasks where id=$1', [task])).rows[0].done, true)
  await db.exec('reset role')
  await db.query('insert into admins(user_id) values($1)', [guest])
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${guest}',false)`)
  assert.equal((await db.query('select can($1,$2) as ok', [w, 'wedding'])).rows[0].ok, true)
  assert.ok((await db.query('select admin_directory() as r')).rows[0].r.people.length >= 2)
  await assert.rejects(() => db.query('select admin_set_user($1,false)', [guest]), /Cannot remove your own/)
  const platformReport = (await db.query('select platform_report(0) as r')).rows[0].r
  assert.ok(platformReport.summary.events >= 3)
  const platform = (await db.query("select * from platform_activity('record','tasks.created')")).rows
  assert.equal(platform.length, 50)
  assert.equal(platform[0].wedding_id, event)
  assert.equal('actor' in platform[0], false)
  assert.equal('details' in platform[0], false)
  await db.exec('reset role')
  await db.query("update weddings set starts_at=now()-interval '100 days' where id=$1", [event])
  await db.query('select purge_guest_data()')
  assert.equal((await db.query('select count(*)::int as n from audit where wedding_id=$1', [event])).rows[0].n, 0)
  }
  console.log('Migrations, permissions, registration, queue and room check-in checks passed.')
} finally {
  await db.close()
}
