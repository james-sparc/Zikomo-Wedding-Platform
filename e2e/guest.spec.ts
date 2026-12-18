import { test, expect } from '@playwright/test'

const wedding = {
  id: '11111111-1111-4111-8111-111111111111',
  names: 'Maya and Tobi',
  venue: 'Garden Hall',
  country: 'Malawi',
  region: 'Central',
  timezone: 'Africa/Blantyre',
  starts_at: '2030-01-01T12:00:00Z',
  procession_at: '2030-01-01T14:00:00Z',
  visibility: 'public',
  access_type: 'open',
  paused: false,
}
test('guest joins by code and reserves a slot', async ({ page }) => {
  let submitted: any
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const name = route.request().url().split('/').pop()
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const result =
      name === 'lookup_wedding'
        ? wedding
        : name === 'wedding_view'
          ? { wedding, programme: [], member: false }
          : name === 'available_slots'
            ? [{ slot: 0, time: wedding.procession_at, available: true }]
            : name === 'song_duplicate'
              ? false
              : name === 'register_slot'
                ? ((submitted = route.request().postDataJSON()), { id: 'registration', token: 'secret' })
                : null
    await route.fulfill({ json: result, headers })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Join by code' }).click()
  await page.getByLabel('Join code').fill('ABCDEF0123456789')
  await page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(page.getByText('Maya and Tobi', { exact: false }).first()).toBeVisible()
  if (process.env.CAPTURE_DESIGN === '1') {
    await page.screenshot({ path: 'docs/design/guest-overview-desktop.png', fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByText('WEDDING WORKSPACE')).toHaveCount(0)
    await page.screenshot({ path: 'docs/design/guest-overview-mobile.png' })
  }
  await page.getByRole('button', { name: 'Register', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Alex')
  await page.getByRole('switch', { name: 'Consent' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Alex', { exact: true })).toBeVisible()
  expect(submitted.d.name).toBe('Alex')
  expect(submitted.d.slot).toBe(0)
})
