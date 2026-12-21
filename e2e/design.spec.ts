import { test, expect } from '@playwright/test'

const id = '11111111-1111-4111-8111-111111111111'
const encode = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
const session = {
  access_token: encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ sub: id, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.signature',
  refresh_token: 'test-refresh', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer',
  user: { id, email: 'owner@example.test', aud: 'authenticated', role: 'authenticated', created_at: '2025-01-01T00:00:00Z' },
}
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }

test('theme selection persists across screens and reloads', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible()
  await page.goto('/login')
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible()
})

test('landing links to the account screens and dashboard preview', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Every entrance.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('Good to see you again.')).toBeVisible()
  await page.getByRole('button', { name: 'Create an account' }).click()
  await expect(page.getByText('Create your space')).toBeVisible()
  await expect(page.getByLabel('Confirm password')).toBeVisible()
  await page.getByRole('button', { name: 'Back to home' }).click()
  await page.getByRole('button', { name: 'Explore the dashboard' }).click()
  await expect(page.getByText('Your day, beautifully in sync.')).toBeVisible()
  await page.getByRole('button', { name: 'Reports', exact: true }).click()
  await expect(page.getByText('Guest activity over time')).toBeVisible()
  await page.getByRole('button', { name: '30 days' }).click()
  await expect(page.getByText('Chart shows the latest 24 periods. CSV includes the full range.')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download CSV' }).click()
  expect((await download).suggestedFilename()).toBe('gather-report.csv')
})

test('new account continues to event creation after sign up', async ({ page }) => {
  let submitted: any
  await page.route('**/auth/v1/**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    submitted = route.request().postDataJSON()
    await route.fulfill({ json: session, headers })
  })
  await page.route('**/rest/v1/**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    await route.fulfill({ json: [], headers })
  })
  await page.goto('/register?next=create')
  await page.getByLabel('Your name').fill('Owner')
  await page.getByLabel('Email address').fill('owner@example.test')
  await page.getByLabel('Password', { exact: true }).fill('test-password-123')
  await page.getByLabel('Confirm password').fill('test-password-123')
  await page.getByRole('checkbox', { name: /I agree/ }).click()
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await expect.poll(() => submitted?.email).toBe('owner@example.test')
  await expect(page.getByText('Event type', { exact: true })).toBeVisible()
})

test('sign in opens the workspace and keeps the session in this tab by default', async ({ page }) => {
  await page.route('**/auth/v1/**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    await route.fulfill({ json: session, headers })
  })
  await page.route('**/rest/v1/**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    await route.fulfill({ json: [], headers })
  })
  await page.goto('/login')
  await page.getByLabel('Email address').fill('owner@example.test')
  await page.getByLabel('Password', { exact: true }).fill('test-password-123')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('My events', { exact: true }).first()).toBeVisible()
  expect(await page.evaluate(() => !!sessionStorage.getItem('sb-127-auth-token'))).toBe(true)
})

test('capture reference screens', async ({ page }) => {
  test.skip(process.env.CAPTURE_UI_DESIGN !== '1', 'Screenshots are captured on demand')
  test.setTimeout(180000)
  for (const size of ['desktop', 'mobile']) {
    await page.setViewportSize(size === 'desktop' ? { width: 1440, height: 900 } : { width: 390, height: 844 })
    for (const [name, path] of [['landing', '/'], ['login', '/login'], ['register', '/register'], ['dashboard', '/dashboard?preview=1'], ['reports', '/reports?preview=1']]) {
      await page.goto(path, { waitUntil: 'networkidle', timeout: 120000 })
      await page.locator('body').waitFor()
      await page.waitForTimeout(500)
      await page.screenshot({ path: 'docs/design/' + name + '-' + size + '.png' })
    }
  }
})

test('guest invitation opens the live registration screen', async ({ page }) => {
  const wedding = {
    id: '22222222-2222-4222-8222-222222222222', kind: 'wedding', names: 'Okafor–Mensah',
    starts_at: '2026-10-24T16:00:00Z', timezone: 'Africa/Accra', venue: 'Labadi Beach Hotel',
    country: 'Ghana', region: 'Accra', visibility: 'private', access_type: 'open',
  }
  let submitted: any
  await page.route('**/rest/v1/rpc/**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const name = new URL(route.request().url()).pathname.split('/').pop()
    let result: unknown = null
    if (name === 'lookup_wedding') result = wedding
    if (name === 'wedding_view') result = { wedding, programme: [{ id: 'p1', title: 'Ceremony', starts_at: wedding.starts_at }] }
    if (name === 'available_slots') result = [{ slot: 0, time: '2026-10-24T17:30:00Z', available: true }]
    if (name === 'register_slot') { submitted = route.request().postDataJSON(); result = { id: 'receipt', token: 'private-token' } }
    await route.fulfill({ json: result, headers })
  })
  await page.goto('/guest')
  await page.getByLabel('Invitation code').fill('ABCDEF0123456789')
  await page.getByRole('button', { name: 'Find invitation' }).click()
  await expect(page.getByText('Join the celebration')).toBeVisible()
  await expect(page.getByText('Public programme')).toBeVisible()
  await expect(page.getByRole('button', { name: /Just me/ })).toBeVisible()
  if (process.env.CAPTURE_UI_DESIGN === '1') {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.screenshot({ path: 'docs/design/guest-desktop.png' })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: 'docs/design/guest-mobile.png' })
  }
  await page.getByLabel('Name', { exact: true }).fill('Adaeze')
  await page.getByRole('checkbox', { name: /I agree/ }).click()
  await page.getByRole('button', { name: 'Reserve my place' }).click()
  await expect(page.getByText('Adaeze', { exact: true })).toBeVisible()
  expect(submitted.d.kind).toBe('individual')
  expect(submitted.d.slot).toBe(0)
})
