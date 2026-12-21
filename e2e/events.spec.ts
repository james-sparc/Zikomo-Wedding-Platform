import { test, expect } from '@playwright/test'
import QRCode from 'qrcode'

const event = {
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'event',
  names: 'Community Conference',
  venue: 'Main Hall',
  country: 'Malawi',
  region: 'Central',
  timezone: 'Africa/Blantyre',
  starts_at: '2030-01-01T12:00:00Z',
  visibility: 'public',
  access_type: 'open',
}
const room = '0123456789abcdef0123456789abcdef'
const guest = '22222222-2222-4222-8222-222222222222'

test('organizer selects a conference type when creating an event', async ({ page }) => {
  const user = '11111111-1111-4111-8111-111111111111'
  const encode = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
  const session = {
    access_token: encode({ alg: 'HS256', typ: 'JWT' }) + '.' +
      encode({ sub: user, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.signature',
    refresh_token: 'test-refresh', expires_at: Math.floor(Date.now() / 1000) + 3600,
    expires_in: 3600, token_type: 'bearer',
    user: { id: user, email: 'owner@example.test', aud: 'authenticated', role: 'authenticated', created_at: '2025-01-01T00:00:00Z' },
  }
  await page.addInitScript((v) => localStorage.setItem('sb-127-auth-token', JSON.stringify(v)), session)
  let created: any
  await page.route('**/rest/v1/**', async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    let result: unknown = []
    if (name === 'create_event') { created = route.request().postDataJSON(); result = event.id }
    if (name === 'wedding_view') result = { wedding: { ...event, owner_id: user, event_type: 'conference' }, programme: [], member: true }
    await route.fulfill({ json: result, headers })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Create event', exact: true }).click()
  await page.getByRole('button', { name: 'Conference', exact: true }).click()
  if (process.env.CAPTURE_EVENT_DESIGN === '1') {
    await page.waitForTimeout(700)
    await page.screenshot({ path: 'docs/design/event-create-desktop.png' })
  }
  await page.getByLabel('Event name').fill('Community Conference')
  await page.getByLabel('Date and time').fill('2030-01-01 12:00')
  await page.getByLabel('Venue').fill('Main Hall')
  await page.getByLabel('Region').fill('Central')
  await page.getByRole('button', { name: 'Create event', exact: true }).last().click()
  await expect.poll(() => created?.d?.event_type).toBe('conference')
  if (process.env.CAPTURE_EVENT_DESIGN === '1') {
    await expect(page.getByText('CONFERENCE', { exact: true })).toBeVisible()
    await page.screenshot({ path: 'docs/design/event-overview-desktop.png' })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: 'docs/design/event-overview-mobile.png', fullPage: true })
  }
})

test('an anonymous attendee registers and checks into a room', async ({ page }) => {
  let checkIn: any
  await page.route('**/rest/v1/**', async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    let result: unknown = []
    if (name === 'lookup_wedding') result = event
    if (name === 'wedding_view') result = { wedding: event, programme: [], member: false }
    if (name === 'register_event_guest') result = { guest_token: guest, name: 'Alex' }
    if (name === 'room_info') result = { wedding_id: event.id, event: event.names, room: 'Hall A' }
    if (name === 'room_self_check_in') {
      checkIn = route.request().postDataJSON()
      result = { name: 'Alex', room: 'Hall A', already_present: false }
    }
    await route.fulfill({ json: result, headers })
  })
  await page.goto('/join/ABCDEF0123456789')
  await page.getByRole('button', { name: 'Register for event' }).click()
  await page.getByLabel('Your name').fill('Alex')
  await page.getByRole('button', { name: 'Register', exact: true }).click()
  await expect(page.getByText('Registration complete. Save this QR code for entry.')).toBeVisible()
  await page.goto('/room/' + room)
  await page.getByRole('button', { name: 'Check myself in' }).click()
  await expect(page.getByText('Alex · Hall A · Present')).toBeVisible()
  expect(checkIn).toEqual({ room_token: room, guest_token: guest })
})

test('the web scanner reads a room QR from a camera stream', async ({ page }) => {
  const image = await QRCode.toDataURL('zikomo://room/' + room)
  await page.addInitScript((data) => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 400
      canvas.height = 400
      const ctx = canvas.getContext('2d')!
      const picture = new Image()
      picture.src = data
      await picture.decode()
      ctx.drawImage(picture, 0, 0, 400, 400)
      setInterval(() => ctx.drawImage(picture, 0, 0, 400, 400), 100)
      return canvas.captureStream(10)
    } })
  }, image)
  await page.route('**/rest/v1/**', async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    await route.fulfill({
      json: name === 'room_info' ? { wedding_id: event.id, event: event.names, room: 'Hall A' } : [],
      headers,
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Scan QR' }).click()
  await page.getByRole('button', { name: 'Allow camera' }).click()
  await expect(page.getByText('Hall A')).toBeVisible()
})
