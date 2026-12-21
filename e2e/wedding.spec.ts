import { test, expect } from '@playwright/test'

test('organizer creates a wedding and invites an MC', async ({ page }) => {
  const user = '11111111-1111-4111-8111-111111111111'
  const wid = '22222222-2222-4222-8222-222222222222'
  const encode = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
  const session = {
    access_token:
      encode({ alg: 'HS256', typ: 'JWT' }) +
      '.' +
      encode({ sub: user, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) +
      '.signature',
    refresh_token: 'test-refresh',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: user,
      email: 'owner@example.test',
      aud: 'authenticated',
      role: 'authenticated',
      created_at: '2025-01-01T00:00:00Z',
    },
  }
  await page.addInitScript((v) => localStorage.setItem('sb-127-auth-token', JSON.stringify(v)), session)
  let created = false
  let invitation: any
  const wedding = {
    id: wid,
    owner_id: user,
    names: 'Chikondi and Tiwonge',
    venue: 'Garden Hall',
    country: 'Malawi',
    region: 'Central',
    currency: 'MWK',
    timezone: 'Africa/Blantyre',
    starts_at: '2030-01-01T12:00:00Z',
    procession_at: '2030-01-01T14:00:00Z',
    visibility: 'private',
    access_type: 'open',
    paused: false,
  }
  await page.route('**/rest/v1/**', async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    let result: unknown = []
    if (name === 'memberships' && created) result = [{ wedding_id: wid, user_id: user, role: 'couple' }]
    if (name === 'weddings' && created) result = [wedding]
    if (name === 'profiles') result = [{ id: user, name: 'Owner', language: 'en' }]
    if (name === 'create_wedding') {
      created = true
      result = wid
    }
    if (name === 'wedding_view')
      result = {
        wedding,
        programme: [
          {
            id: 'p1',
            title: 'Wedding ceremony',
            starts_at: wedding.starts_at,
            position: 0,
            visibility: 'public',
            notes: '',
          },
        ],
        member: true,
      }
    if (name === 'guests' && created)
      result = [
        {
          id: 'g1',
          wedding_id: wid,
          name: 'Chisomo Banda',
          status: 'confirmed',
          plus_ones: 1,
          table_number: '4',
          qr_token: 'guest-qr',
          contact: null,
        },
      ]
    if (name === 'registrations' && created)
      result = [
        {
          id: 'r1',
          wedding_id: wid,
          name: 'Banda family',
          kind: 'group',
          people: 4,
          slot: 0,
          song: 'Celebration',
          song_link: '',
          note: '',
          song_approved: true,
          status: 'calling',
          position: 0,
        },
      ]
    if (name === 'tasks' && created) result = [{ id: 't1', title: 'Confirm venue', done: true }]
    if (name === 'budget' && created) result = [{ id: 'b1', title: 'Venue', planned: 500000 }]
    if (name === 'pledges' && created)
      result = [{ id: 'p1', name: 'Family', pledged: 20000, received: 10000 }]
    if (name === 'manage') {
      invitation = route.request().postDataJSON()
      result = { id: '33333333-3333-4333-8333-333333333333' }
    }
    if (name === 'workspace_activity') result = [{
      id: 'activity-1', actor: user, action: 'guest.add', source: 'action',
      details: {}, created_at: '2030-01-01T12:00:00Z',
    }]
    await route.fulfill({ json: result, headers })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Create wedding', exact: true }).click()
  if (process.env.CAPTURE_DESIGN === '1') await page.screenshot({ path: 'docs/design/create-wedding.png' })
  await page.getByLabel('Name', { exact: true }).fill('Chikondi and Tiwonge')
  await page.getByLabel('Date and time').fill('2030-01-01 14:00')
  await page.getByLabel('Venue').fill('Garden Hall')
  await page.getByLabel('Region').fill('Central')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByLabel('Registration opens').fill('2029-12-01 10:00')
  await page.getByLabel('Registration closes').fill('2030-01-01 15:00')
  await page.getByLabel('Procession starts').fill('2030-01-01 16:00')
  await page.getByRole('button', { name: 'Create wedding', exact: true }).last().click()
  await page.getByRole('button', { name: 'Team', exact: true }).click()
  await page.getByRole('button', { name: 'Invite', exact: true }).click()
  await page.getByLabel('Contact').fill('mc@example.test')
  await page.getByRole('button', { name: 'MC', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => invitation?.action).toBe('invite')
  expect(invitation.d.role).toBe('mc')
  await page.getByRole('button', { name: 'Activity', exact: true }).first().click()
  await expect(page.getByText('guest.add', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Record changes', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeVisible()
  if (process.env.CAPTURE_DESIGN === '1') {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 800 })
      for (const name of [
        'Overview',
        'Procession',
        'Guests',
        'Programme',
        'Team',
        'Checklist',
        'Budget',
        'Pledges',
        'Settings',
      ]) {
        await page.getByRole('button', { name, exact: true }).first().click()
        await expect(page.getByText(name, { exact: true }).last()).toBeVisible()
        await page.screenshot({ path: 'docs/design/' + name.toLowerCase() + '-' + width + '.png' })
      }
    }
  }
})
