import { expect, test } from '@playwright/test'
import { labIds, labs } from '../../src/lab/catalog'
import { lessons } from '../../src/content'
test.use({ reducedMotion: 'reduce' })

for (let i = 0; i < labIds.length; i += 4) {
  const ids = labIds.slice(i, i + 4)
  test('切换与教学 · ' + ids.join(' / '), async ({ page }, info) => {
    test.setTimeout(120000)
    const errors: string[] = []
    const workers: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    page.on('worker', (w) => workers.push(w.url()))
    await page.goto('./')
    for (const id of ids) {
      await page.locator('.lab-link').nth(labIds.indexOf(id)).click()
      await expect(page.locator('h1')).toContainText(labs[id].title)
      await expect(page.locator('.chart')).toHaveCount(3)
      const data = await page
        .locator('.chart canvas.drawing')
        .evaluateAll((nodes) =>
          nodes.map((node) => [(node as HTMLCanvasElement).width, (node as HTMLCanvasElement).height]),
        )
      expect(data.every(([w, h]) => w >= 200 && h >= 145)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440)
      if (process.env.CAPTURE) {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: info.outputPath(id + '.png'), fullPage: true })
      }
      const first = page.locator('.controls input[type=range]').first()
      await first.focus()
      const before = await first.inputValue()
      await first.press('ArrowRight')
      if ((await first.inputValue()) === before) await first.press('ArrowLeft')
      await expect(first).not.toHaveValue(before)
      await page.getByRole('button', { name: '重置', exact: true }).click()
      await expect(first).toHaveValue(before)
      await page.getByRole('button', { name: '原理与推导' }).click()
      await expect(page.locator('.equation .katex')).toHaveCount(lessons[id].derivation.length + 1)
      await expect(page.locator('.katex-error')).toHaveCount(0)
      if (process.env.CAPTURE && ['series', 'convolution', 'ber', 'ofdm'].includes(id)) {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: info.outputPath(id + '-math.png'), fullPage: true })
      }
      await page.getByRole('button', { name: '自测练习' }).click()
      const sets = page.locator('.quiz fieldset')
      for (let j = 0; j < 3; j++)
        await sets.nth(j).getByRole('button').nth(lessons[id].quiz[j][2]).click()
      await expect(page.getByText('答对 3 题')).toBeVisible()
      await page.getByRole('button', { name: '重新作答' }).click()
      await expect(page.getByText('答对 0 题')).toBeVisible()
      await page.getByRole('button', { name: '典型例题' }).click()
      await expect(page.locator('.conclusion')).toContainText(lessons[id].example.answer)
      await page.getByRole('button', { name: '在实验中验证' }).click()
      await expect(page.locator('.controls')).toBeVisible()
      await expect(page.locator('canvas.drawing')).toHaveCount(3)
      expect(errors).toEqual([])
    }
    expect(workers.some((url) => url.includes('simulation.worker'))).toBe(true)
  })
}
