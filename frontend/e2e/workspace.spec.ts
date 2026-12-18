import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'

const routes = [
  ['/', 'Optimization Studio'], ['/studio', 'Optimization Studio'], ['/observatory', 'Agent Observatory'],
  ['/reasoning', 'Reasoning Lab'], ['/results', 'Image Results'], ['/memory', 'Memory Explorer'],
  ['/evaluation', 'Evaluation Laboratory'], ['/history', 'Session History'],
  ['/coverage', 'Assignment Coverage'], ['/settings', 'Settings'],
] as const

test('all ten pages render without browser errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  for (const [path, title] of routes) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('sample selection shows verified image and objective controls', async ({ page }) => {
  await page.goto('/studio')
  await page.getByRole('combobox', { name: 'Try a sample' }).selectOption('demo-photo')
  await expect(page.getByAltText('Selected original')).toBeVisible()
  await expect(page.getByText('demo-photo.png')).toBeVisible()
  await page.getByRole('combobox', { name: 'Reasoning method' }).selectOption('tree_of_thought')
  await expect(page.getByText('Measured branches compete for selection.')).toBeVisible()
})

test('mobile navigation keeps every page reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link')).toHaveCount(10)
  await page.getByRole('link', { name: 'Agents', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Agent Observatory', exact: true })).toBeVisible()
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(overflows).toBe(false)
})

test('overview uses a real interactive five-node React Flow and session data', async ({ page }) => {
  await page.goto(process.env.COMPRESSAI_EVIDENCE_SESSION ? `/?session=${process.env.COMPRESSAI_EVIDENCE_SESSION}` : '/')
  await expect(page.locator('.react-flow__node-agent')).toHaveCount(5)
  await expect(page.locator('.react-flow__edge').first()).toBeVisible()
  await page.getByRole('button', { name: 'Inspect Image Analysis', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Close agent inspector' })).toBeVisible()
  await expect(page.getByText('Profiles the original and retrieves relevant experience.')).toBeVisible()
  await expect(page.locator('.react-flow__edge.animated')).toHaveCount(0)
})

test('recorded live session supports evidence replay and downloads', async ({ page, request }) => {
  const id = process.env.COMPRESSAI_EVIDENCE_SESSION
  test.skip(!id, 'Set COMPRESSAI_EVIDENCE_SESSION to a successful genuine execution.')
  await page.goto(`/observatory/${id}`)
  await expect(page.getByRole('button', { name: 'Replay', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Replay', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Latest', exact: true }).click()
  const log = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Execution log' }) })
  await expect(log.getByText('Image profile is ready for strategy selection.').first()).toBeVisible()
  await page.getByRole('link', { name: 'Image results', exact: true }).last().click()
  await expect(page.getByRole('heading', { name: 'Before and after' })).toBeVisible()
  const download = page.getByRole('link', { name: 'Download image' })
  await expect(download).toBeVisible()
  const href = await download.getAttribute('href')
  expect((await request.get(href!)).ok()).toBe(true)
})

test('uploaded image advances through genuine NVIDIA WebSocket events', async ({ page }) => {
  test.skip(process.env.COMPRESSAI_RUN_LIVE !== '1', 'Enable this test to spend one NVIDIA optimization run.')
  test.setTimeout(180000)
  const received: { type: string; source: string; sequence: number }[] = []
  await page.addInitScript(() => {
    const monitor = new MutationObserver(() => {
      if (document.querySelector('.react-flow__edge.animated')) document.documentElement.dataset.observedMessageEdge = 'true'
    })
    monitor.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
  })
  page.on('websocket', socket => {
    if (!socket.url().includes('/ws/v1/sessions/')) return
    socket.on('framereceived', frame => {
      const event = JSON.parse(frame.payload.toString())
      if (event.sequence) received.push(event)
    })
  })
  await page.goto('/')
  await page.getByLabel('Upload image from Overview', { exact: true }).setInputFiles(resolve('../workspace/datasets/demo-photo.png'))
  await expect(page).toHaveURL(/\/studio\?session=/)
  await expect(page.getByAltText('Selected original')).toBeVisible()
  await page.getByRole('combobox', { name: 'Reasoning method' }).selectOption('input_output')
  await page.getByRole('button', { name: 'Start optimization', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Agent Observatory', exact: true })).toBeVisible()
  await expect.poll(() => received.some(event => event.type === 'MESSAGE_RECEIVED' && event.source === 'live_nvidia'), { timeout: 135000 }).toBe(true)
  await expect.poll(() => received.some(event => event.type === 'QUALITY_MEASURED' && event.source === 'live_nvidia'), { timeout: 135000 }).toBe(true)
  await expect(page.locator('html')).toHaveAttribute('data-observed-message-edge', 'true')
  expect(received.map(event => event.sequence)).toEqual([...received.map(event => event.sequence)].sort((a, b) => a - b))
  await expect(page.getByRole('heading', { name: 'Iteration timeline', exact: true })).toBeVisible()
})
