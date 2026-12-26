import { test, expect } from '@playwright/test'

test('珠光动效扫过标题并可在设置中关闭', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('./')
  const data = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('.opal')!
    const start = performance.now()
    const samples: number[] = []
    const frames: number[] = []
    let last = start
    await new Promise<void>((resolve) => {
      function frame(now: number) {
        frames.push(now - last)
        last = now
        if ((samples.length < 2 && now - start < 250) || (now - start > 1760 && samples.length < 4)) {
          const pixel = canvas
            .getContext('2d')!
            .getImageData(canvas.width * 0.59, canvas.height / 2, 1, 1).data
          samples.push(pixel[0] + pixel[1] + pixel[2])
        }
        if (now - start > 2300) resolve()
        else requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    return { frames, samples }
  })
  const durations = data.frames.slice(1).sort((a, b) => a - b)
  console.log(
    '标题动画帧数',
    durations.length,
    '中位间隔(ms)',
    durations[Math.floor(durations.length * 0.5)]?.toFixed(1),
    '像素采样',
    data.samples,
  )
  expect(Math.max(...data.samples) - Math.min(...data.samples)).toBeGreaterThan(25)
  await page.getByRole('button', { name: '外观设置' }).click()
  if (process.env.CAPTURE) await page.screenshot({ path: info.outputPath('settings.png') })
  await page.getByRole('switch', { name: '珠光流动与切换动效' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'false')
})

test('改变观测信噪比会同步主图、星座与误码统计', async ({ page }) => {
  await page.goto('./#/ber')
  await expect(page.locator('.detail h2')).toContainText('6 dB')
  await expect(page.locator('output.time')).toHaveText('6 dB')
  const before = await page.locator('.readings').innerText()
  await page.getByRole('slider', { name: '观测点' }).press('ArrowRight')
  await expect(page.locator('.detail h2')).toContainText('7 dB')
  await expect(page.locator('output.time')).toHaveText('7 dB')
  await page.getByRole('slider', { name: '仿真进度' }).press('End')
  await expect(page.locator('.detail h2')).toContainText('16 dB')
  await expect(page.locator('.readings')).not.toHaveText(before, { useInnerText: true })
  await page.getByRole('button', { name: '回到起点' }).click()
  await expect(page.locator('.detail h2')).toContainText('0 dB')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await expect(page.locator('.detail h2')).toContainText('1 dB')
  await page.getByRole('button', { name: '暂停', exact: true }).click()
})
