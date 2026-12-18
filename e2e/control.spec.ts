import { test, expect } from '@playwright/test'

const userId = '22222222-2222-4222-8222-222222222222'
const wedding = {
  id: '11111111-1111-4111-8111-111111111111',
  owner_id: '33333333-3333-4333-8333-333333333333',
  names: 'Tiwonge and Chikondi',
  venue: 'Lakeview Garden',
  country: 'Malawi',
  region: 'Central',
  timezone: 'Africa/Blantyre',
  starts_at: '2030-01-01T12:00:00Z',
  procession_at: '2030-01-01T14:00:00Z',
  visibility: 'public',
  access_type: 'open',
  paused: false,
}
test('MC controls the live queue and syncs after reconnecting', async ({ page, context }) => {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const session = {
    access_token:
      encode({ alg: 'HS256', typ: 'JWT' }) +
      '.' +
      encode({ sub: userId, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) +
      '.signature',
    refresh_token: 'test-refresh',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: userId,
      email: 'mc@example.test',
      aud: 'authenticated',
      role: 'authenticated',
      created_at: '2025-01-01T00:00:00Z',
    },
  }
  await page.addInitScript((v) => localStorage.setItem('sb-127-auth-token', JSON.stringify(v)), session)
  let queue = [
    {
      id: '44444444-4444-4444-8444-444444444444',
      wedding_id: wedding.id,
      user_id: null,
      name: 'Banda family',
      kind: 'group',
      people: 4,
      slot: 0,
      song: 'Celebration',
      song_link: '',
      note: '',
      song_approved: true,
      status: 'queued',
      position: 0,
    },
    {
      id: '55555555-5555-4555-8555-555555555555',
      wedding_id: wedding.id,
      user_id: null,
      name: 'Mphatso',
      kind: 'individual',
      people: 1,
      slot: 1,
      song: 'Welcome',
      song_link: '',
      note: '',
      song_approved: true,
      status: 'queued',
      position: 1,
    },
  ]
  const membership = { wedding_id: wedding.id, user_id: userId, role: 'mc' }
  await page.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request().url()),
      name = url.pathname.split('/').pop()
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    let result: unknown = []
    if (name === 'memberships') result = [membership]
    if (name === 'weddings') result = [wedding]
    if (name === 'profiles') result = [{ id: userId, name: 'MC', language: 'en' }]
    if (name === 'wedding_view') result = { wedding, programme: [], member: true }
    if (name === 'registrations') result = queue
    if (name === 'queue_action') {
      const body = route.request().postDataJSON()
      if (body.action === 'call')
        queue = queue.map((r) => (r.id === body.d.id ? { ...r, status: 'calling' } : r))
      if (body.action === 'done')
        queue = queue.map((r) => (r.id === body.d.id ? { ...r, status: 'done' } : r))
      result = 1
    }
    await route.fulfill({ json: result, headers })
  })
  await page.goto('/')
  await page.getByRole('button', { name: /Tiwonge and Chikondi/ }).click()
  await page.getByRole('button', { name: 'Procession', exact: true }).first().click()
  await expect(page.getByText('Banda family').first()).toBeVisible()
  if (process.env.CAPTURE_DESIGN === '1') {
    await page.screenshot({ path: 'docs/design/mc-desktop.png', fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByText('WEDDING WORKSPACE')).toHaveCount(0)
    await page.screenshot({ path: 'docs/design/mc-mobile.png' })
  }
  await page.getByRole('button', { name: 'Call', exact: true }).click()
  await expect.poll(() => queue[0].status).toBe('calling')
  await context.setOffline(true)
  await expect(page.getByText('Offline', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm', exact: true }).click()
  expect(queue[0].status).toBe('calling')
  await context.setOffline(false)
  await expect.poll(() => queue[0].status).toBe('done')
})
