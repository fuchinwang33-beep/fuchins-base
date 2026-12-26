import { expect, test } from '@playwright/test'
for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [768, 1024],
  [390, 844],
]) {
  test('响应式画布 ' + width + '×' + height, async ({ page }, testInfo) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await expect(page.locator('.chart canvas.drawing')).toHaveCount(3)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
    await expect(page.locator('h1')).toContainText('傅里叶级数')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    expect(errors).toEqual([])
    if (process.env.CAPTURE) {
      await page.waitForTimeout(2000)
      await page.screenshot({ path: testInfo.outputPath('lab.png'), fullPage: true })
    }
  })
}
