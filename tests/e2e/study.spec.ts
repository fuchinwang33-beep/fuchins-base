import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

test('在实验中验证会定位解析时刻，单步与进度条保持同步', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const [id, t] of [
    ['signals', '0.0833 s'],
    ['convolution', '1.00 s'],
    ['z', 'n = 2'],
    ['series', '0.25 s'],
  ]) {
    await page.goto('./#/' + id + '?view=example')
    await page.getByRole('button', { name: '在实验中验证' }).click()
    await expect(page.locator('output.time')).toHaveText(t)
    await expect(page.getByRole('button', { name: '播放', exact: true })).toBeVisible()
    if (process.env.CAPTURE && id === 'series')
      await page.screenshot({ path: info.outputPath('example.png'), fullPage: true })
  }
  const time = page.locator('output.time')
  await page.getByRole('slider', { name: '仿真进度' }).press('ArrowRight')
  await expect(time).toHaveText('0.252 s')
  await page.getByRole('button', { name: '前进一步' }).click()
  await expect(time).toHaveText('0.254 s')
  expect(errors).toEqual([])
})

test('放大频谱后可用鼠标和键盘平移到视窗两端', async ({ page }) => {
  await page.goto('./#/fft')
  await page.getByRole('button', { name: '放大查看FFT 幅度谱' }).click()
  const dialog = page.getByRole('dialog')
  const chart = dialog.getByRole('img')
  await dialog.getByRole('button', { name: '放大', exact: true }).click()
  await expect(chart).toHaveAttribute('aria-description', '横轴视窗 128 至 384')
  const { x, y, width, height } = (await chart.boundingBox())!
  await page.mouse.move(x + width * 0.8, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width * 0.15, y + height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(chart).toHaveAttribute('aria-description', '横轴视窗 256 至 512')
  await chart.focus()
  for (let i = 0; i < 7; i++) await chart.press('ArrowLeft')
  await expect(chart).toHaveAttribute('aria-description', '横轴视窗 0 至 256')
  await dialog.getByRole('button', { name: '缩小', exact: true }).click()
  await expect(chart).toHaveAttribute('aria-description', '横轴视窗 0 至 512')
})

test('切换原理页和刷新不会丢失本标签页的自测进度', async ({ page }) => {
  await page.goto('./#/sampling?view=quiz')
  await page.locator('.answer').first().click()
  await expect(page.locator('.score')).toContainText('已答 1 / 3')
  await page.getByRole('button', { name: '原理与推导' }).click()
  await expect(page.locator('.main-equation .katex')).toHaveCount(1)
  await page.getByRole('button', { name: '自测练习' }).click()
  await expect(page.locator('.explain')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.score')).toContainText('已答 1 / 3')
  await page.getByRole('button', { name: '重新作答' }).click()
  await expect(page.locator('.score')).toContainText('已答 0 / 3')
})

test('Worker 无法启动时仍能按最新参数计算', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', {
      value: class UnavailableWorker {
        constructor() {
          throw Error('unavailable')
        }
      },
    })
  })
  await page.goto('./#/series')
  const slider = page.getByRole('slider', { name: '谐波项数' })
  await slider.press('End')
  await expect(page.locator('.readings')).toContainText('49 Hz')
  await slider.press('Home')
  await expect(page.locator('.readings')).toContainText('1 Hz')
  await expect(page).toHaveURL(/#\/series\?terms=1$/)
})

test('更改斜坡方向、比较 BPSK、切换均衡模式', async ({ page }) => {
  await page.goto('./#/convolution')
  await page.getByRole('group', { name: '冲激响应 h(τ)' }).getByRole('button', { name: '斜坡' }).click()
  await expect(page.locator('.readings')).toContainText('3.5 s')
  await page.goto('./#/ber?mode=0')
  await page.getByRole('switch', { name: '对比 16QAM' }).click()
  await expect(page.locator('.legend')).toContainText('16QAM 理论')
  await page.goto('./#/ofdm')
  await expect(page.locator('.desk[data-lab="ofdm"] .chart')).toHaveCount(3)
  const evm = page.locator('.readings strong').last()
  await expect(evm).toBeVisible()
  await page.getByRole('button', { name: '双径', exact: true }).click()
  await expect.poll(async () => Number.parseFloat(await evm.innerText())).toBeGreaterThan(50)
  await page.getByRole('button', { name: '双径均衡', exact: true }).click()
  await expect.poll(async () => Number.parseFloat(await evm.innerText())).toBeLessThan(12)
})

test('前一个实验延迟写入的网址不能覆盖刚到达的新实验', async ({ page }) => {
  await page.goto('./#/series')
  const slider = page.getByRole('slider', { name: '谐波项数' })
  await slider.press('End')
  // Reproduce the ordering where the URL has changed but hashchange runs
  // after the 320 ms history debounce, even on an otherwise idle CPU.
  await page.evaluate(() => {
    history.pushState(null, '', '#/ofdm')
    window.setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 450)
  })
  await expect(page.locator('.desk[data-lab="ofdm"] .chart')).toHaveCount(3)
  await expect(page).toHaveURL(/#\/ofdm$/)
})
