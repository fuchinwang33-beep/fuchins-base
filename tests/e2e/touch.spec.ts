import { expect, test } from '@playwright/test'
import { labIds } from '../../src/lab/catalog'
test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: 'reduce' })

test('平板触控 · 导航、参数、时间轴、原理与例题', async ({ page }, info) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto('./')
  await expect(page.locator('.chart')).toHaveCount(3)
  const range = page.getByRole('slider', { name: '谐波项数' })
  await range.tap()
  expect(Number(await range.inputValue())).toBeGreaterThan(10)
  await page.getByRole('button', { name: '三角波', exact: true }).tap()
  await expect(page.locator('.observations')).toContainText('三角波')
  await page.getByRole('switch', { name: '各次谐波' }).tap()
  await page.locator('.main .drawing').tap()
  if (process.env.CAPTURE) await page.screenshot({ path: info.outputPath('touch.png'), fullPage: true })
  await page.getByRole('button', { name: '打开实验导航' }).tap()
  await page.getByRole('button', { name: '卷积动态演示' }).tap()
  await expect(page.locator('.main h2')).toHaveText('翻转与平移')
  await page.getByRole('button', { name: '原理与推导' }).tap()
  await expect(page.locator('.main-equation .katex')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(820)
  await page.setViewportSize({ width: 1180, height: 820 })
  await page.getByRole('button', { name: '典型例题' }).tap()
  await page.getByRole('button', { name: '在实验中验证' }).tap()
  await expect(page.getByRole('slider', { name: '输入宽度' })).toHaveValue('2')
})
for (const [width, height] of [
  [1024, 768],
  [768, 1024],
  [390, 844],
]) {
  test('全部实验避免溢出 · ' + width, async ({ page }) => {
    test.setTimeout(120000)
    const errors: string[] = []
    await page.setViewportSize({ width, height })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('./')
    for (const id of labIds) {
      await page.goto('./#/' + id)
      await expect(page.locator('.desk[data-lab=' + id + '] .chart')).toHaveCount(3)
      await page.evaluate(() => document.fonts.ready)
      const problems = await page.evaluate(() => {
        const bad: string[] = []
        for (const item of document.querySelectorAll<HTMLElement>(
          '.card-heading, .choice, .transport, .param-row, .toggle, .tabs, .banner-title, .choices button, .plot-wrap',
        )) {
          // Heading and transport actions extend a few pixels into the padding to
          // enlarge touch targets. Check against the actual clipping boundary.
          if (item.matches('.card-heading, .transport')) {
            const box = item.closest('.glass')!.getBoundingClientRect()
            const children = [...item.children].filter((el) => el.getBoundingClientRect().width)
            for (const child of children) {
              const bounds = child.getBoundingClientRect()
              if (bounds.left < box.left || bounds.right > box.right)
                bad.push('clipped: ' + item.className + ' ' + child.className)
            }
          } else if (item.scrollWidth > item.clientWidth + 2)
            bad.push(item.className + ' ' + item.scrollWidth + '/' + item.clientWidth)
        }
        if (document.documentElement.scrollWidth > innerWidth) bad.push('document')
        return bad
      })
      if (problems.length) errors.push(id + ': ' + problems.join(', '))
    }
    expect(errors).toEqual([])
  })
}
