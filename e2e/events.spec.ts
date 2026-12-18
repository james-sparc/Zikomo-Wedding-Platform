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
