import { test, expect } from '@playwright/test'

// Drive animation time explicitly so the jump timing is independent of CI speed.
async function manualFrames(page) {
  await page.addInitScript(() => {
    let tick, time
    const nativeFrame = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => {
      if (callback.name !== 'frame') return nativeFrame(callback)
      tick = callback
      time ??= performance.now()
      return 1
    }
    window.advance = (ms) => {
      while (ms > 0) {
        const dt = Math.min(ms, 100)
        tick((time += dt))
        ms -= dt
      }
    }
  })
  await page.goto('/')
  const advance = (ms) => page.evaluate((n) => window.advance(n), ms)
  await advance(20)
  return advance
}

async function gamepad(page) {
  await page.addInitScript(() => {
    window.buttons = []
    navigator.getGamepads = () =>
      window.buttons
        ? [
            {
              index: 0,
              connected: true,
              mapping: 'standard',
              axes: window.axes ?? [0, 0, 0, 0],
              buttons: Array.from({ length: 17 }, (_, i) => ({
                pressed: window.buttons.includes(i),
                value: +window.buttons.includes(i),
              })),
            },
          ]
        : []
  })
}
test('map shows live geometry, restricts navigation and allows room practice', async ({ page }) => {
  const advance = await manualFrames(page)
  await page.keyboard.press('g')
  const heading = page.locator('#atlas h3')
  await expect(page.locator('[data-room]')).toHaveCount(9)
  await expect(page.locator('#gridrooms>svg path')).toHaveCount(10)
  await expect(page.locator('#detail svg')).toHaveAttribute('viewBox', '0 0 32 26')
  await page.keyboard.press('ArrowLeft')
  await expect(heading).toContainText('A1')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await expect(heading).toContainText('B1')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(heading).toContainText('C3')
  await page.keyboard.press('r')
  await advance(100)
  await expect(page.locator('#number')).toContainText('C3 · Practice')
  await page.keyboard.press('Enter')
  await advance(100)
  await expect(page.locator('#number')).toContainText('A1 · Canopy')
})

test('cooldowns, moving terrain and runner freeze on the map', async ({ page }) => {
  const advance = await manualFrames(page)
  await page.keyboard.press('Enter')
  await advance(2400)
  await page.keyboard.press('c')
  await advance(350)
  await expect(page.locator('#slow b')).toHaveText('Ready')
  await expect(page.locator('#double b')).toHaveText('Active')
  await expect(page.locator('#whip b')).toHaveText('Ready')
  await page.keyboard.press('Space')
  await advance(350)
  await expect(page.locator('#slow b')).toContainText('Active')
  await page.keyboard.press('g')
  const current = page.locator('#detail circle')
  const x = await current.getAttribute('cx')
  await advance(5000)
  await expect(current).toHaveAttribute('cx', x)
  await page.keyboard.press('Escape')
  await advance(10)
  await expect(page.locator('dialog')).not.toBeVisible()
  await expect(page.locator('#slow b')).toContainText('Active')
  await advance(2000)
  await expect(page.locator('#slow b')).toHaveText('12s')
  await page.keyboard.press('Space')
  await advance(100)
  await expect(page.locator('#slow b')).toHaveText('12s')
})

test('Xbox face buttons, View map, D-pad and disconnect', async ({ page }) => {
  await gamepad(page)
  const advance = await manualFrames(page)
  async function press(...indices) {
    await page.evaluate((b) => (window.buttons = b), indices)
    await advance(20)
    await page.evaluate(() => (window.buttons = []))
    await advance(20)
  }
  await press(9)
  await press(0, 1, 2, 3)
  await expect(page.locator('#terrain .moved')).toHaveCount(4)
  await expect(page.locator('#faceX strong')).toHaveText('X')
  await press(3)
  await expect(page.locator('#terrain .moved')).toHaveCount(3)
  await press(8)
  await press(13)
  await expect(page.locator('#atlas h3')).toContainText('A2')
  await press(1)
  await advance(1900)
  await press(4)
  await expect(page.locator('#slow b')).toContainText('Active')
  await expect(page.locator('#slow kbd')).toHaveText('LB')
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.evaluate(() => (window.buttons = null))
  await advance(20)
  await expect(page.locator('#heading')).toHaveText('Game paused')
})

test('shrine is the only finish, and replay starts in A1', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const advance = await manualFrames(page)
  await page.locator('#start').click()
  await advance(49000)
  await expect(page.locator('#heading')).toHaveText('Shrine reached')
  await expect(page.locator('#description')).toContainText('A1 → B1 → C1 → C2 → C3')
  await page.locator('#continue').click()
  await advance(100)
  await expect(page.locator('#name')).toHaveText('Crownfall')
  expect(errors).toEqual([])
})

test('both mini maps stay visible and update through the lower tunnel', async ({ page }) => {
  const advance = await manualFrames(page)
  const marker = page.locator('#localView circle')
  const overview = page.locator('#worldView')
  await expect(overview.locator('rect')).toHaveCount(9)
  await expect(overview.locator('path[stroke]')).toHaveCount(10)
  await expect(marker).toBeVisible()
  const start = await marker.getAttribute('cx')
  await page.keyboard.press('Enter')
  await page.keyboard.press('x')
  await advance(2300)
  await expect(marker).not.toHaveAttribute('cx', start)
  await expect(page.locator('#localView [data-block=B]')).toHaveAttribute('height', '1')
  await advance(6100)
  await expect(page.locator('#areaLabel')).toHaveText('Area B1')
  await expect(marker).toBeVisible()
  await expect(overview).toBeVisible()
  await expect(overview.locator('path[stroke="#ffe9a6"]')).toHaveCount(1)
  expect(Number(await marker.getAttribute('cy'))).toBeGreaterThan(20)
})
