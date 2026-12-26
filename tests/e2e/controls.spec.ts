import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { frameFor } from '../../src/charts/geometry'
import { simulate } from '../../src/lab/simulate'
import { defaults } from '../../src/lab/catalog'

test.use({ reducedMotion: 'reduce' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function open(page: Page, id = 'series') {
  await page.goto('./#/' + id)
  await expect(page.locator('.chart')).toHaveCount(3)
}

test('滑杆、手动输入、显示开关、重置与浏览历史', async ({ page }) => {
  await open(page)
  const slider = page.getByRole('slider', { name: '谐波项数' })
  await slider.press('End')
  await expect(slider).toHaveValue('25')
  await expect(page.locator('.readings')).toContainText('49 Hz')
  const value = page.getByRole('textbox', { name: '基波频率数值' })
  await value.fill('1.5')
  await value.press('Enter')
  await expect(page.locator('.readings')).toContainText('73.5 Hz')
  await button(page, '三角波').click()
  await expect(page.locator('.observations')).toContainText('三角波')
  await page.getByRole('switch', { name: '目标波形' }).click()
  await expect(page.locator('.legend')).not.toContainText('目标波形')
  await button(page, '原理与推导').click()
  await expect(page.locator('.lesson-side')).toContainText('1.5')
  await page.goBack()
  await expect(slider).toHaveValue('25')
  await button(page, '重置').click()
  await expect(slider).toHaveValue('5')
  await expect(page.locator('.readings')).toContainText('9 Hz')
})
test('播放与定位、测量、大图缩放、键盘退出', async ({ page }) => {
  await open(page)
  const time = page.locator('output.time')
  const first = await time.innerText()
  await button(page, '播放').click()
  await expect(time).not.toHaveText(first)
  await button(page, '暂停').click()
  await page.getByLabel('播放速度').selectOption('2')
  await button(page, '回到起点').click()
  await expect(time).toHaveText('0.00 s')
  await page.getByRole('slider', { name: '仿真进度' }).press('End')
  await expect(time).toHaveText('2.00 s')
  await button(page, '十字光标测量').click()
  await page.locator('.main .drawing').hover()
  await button(page, '放大查看时域波形').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await button(page, '放大').click()
  await expect(page.getByRole('dialog').locator('.zoom')).toHaveText('2×')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
})
test('直接拖动 S 平面的共轭极点跨越虚轴', async ({ page }) => {
  await open(page, 'laplace')
  const target = page.locator('.secondary .drawing')
  const { x, y, width, height } = (await target.boundingBox())!
  const plot = simulate('laplace', defaults('laplace')).sim.secondary
  const frame = frameFor(plot, width, height)
  await page.mouse.move(x + frame.px(-0.8), y + frame.py(4))
  await page.mouse.down()
  await page.mouse.move(x + frame.px(0.5), y + frame.py(3), { steps: 7 })
  await page.mouse.up()
  await expect(page.locator('.readings')).toContainText('不稳定')
  await expect(page.getByRole('slider', { name: '极点实部' })).toHaveValue('0.5')
})
test('搜索、快捷键、配色和偏好持久化', async ({ page }, info) => {
  await open(page)
  await page.keyboard.press('Control+k')
  const search = page.getByRole('searchbox')
  await expect(search).toBeFocused()
  await search.fill('OFDM')
  await search.press('Enter')
  await expect(page.locator('h1')).toContainText('OFDM')
  await button(page, '外观设置').click()
  await button(page, '紫晶').click()
  await page.getByRole('switch', { name: '深色模式' }).click()
  await button(page, '关闭').click()
  await page.reload()
  await expect(page.locator('.shell')).toHaveAttribute('data-theme', 'light')
  await expect(page.locator('.chart')).toHaveCount(3)
  if (process.env.CAPTURE) await page.screenshot({ path: info.outputPath('light.png'), fullPage: true })
  await button(page, '外观设置').click()
  await expect(button(page, '紫晶')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await button(page, '使用帮助').click()
  await expect(page.getByRole('dialog')).toContainText('读图与测量')
})
test('导出 PNG、中文 CSV、复制可复现的实验链接', async ({ page, context }, info) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page, 'awgn')
  await button(page, '重新生成样本').click()
  for (const name of ['实验图像', '仿真数据']) {
    await button(page, '导出').click()
    const file = page.waitForEvent('download')
    await page.getByRole('button', { name: new RegExp(name) }).click()
    const download = await file
    const out = info.outputPath(download.suggestedFilename())
    await download.saveAs(out)
    const data = await readFile(out)
    if (name === '实验图像') {
      expect(data.subarray(1, 4).toString()).toBe('PNG')
      expect(data.readUInt32BE(16)).toBe(2400)
    } else expect(data.toString()).toContain('接收信号')
  }
  await button(page, '导出').click()
  await button(page, '复制实验链接').click()
  const url = await page.evaluate(() => navigator.clipboard.readText())
  expect(url).toContain('seed=43')
  expect(url).toContain('t=')
  const values = await page.locator('.readings').innerText()
  await page.goto(url)
  await expect(page.locator('.readings')).toHaveText(values, { useInnerText: true })
})

for (const theme of ['dark', 'light']) {
  test('基础可访问性 · ' + theme, async ({ page }) => {
    await open(page)
    if (theme === 'light') await button(page, '切换至浅色').click()
    const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(
      scan.violations.map((v) => [
        v.id,
        ...v.nodes.slice(0, 6).map((n) => [n.target, n.failureSummary]),
      ]),
    ).toEqual([])
  })
}

test('直接拖动截止线、谱峰、判决时刻和衰落门限', async ({ page }) => {
  for (const [id, slot, key, a, b, c, d, value] of [
    ['filter', 'secondary', '截止频率', 140, -25, 236, -25, 236],
    ['fft', 'secondary', '第一频率', 96, 0.65, 60, 0.65, 60],
    ['eye', 'main', '定时偏移', 0, 0, 0.25, 0, 0.25],
    ['rayleigh', 'main', '衰落门限', 0.5, 0.4, 0.5, 1.1, 1.1],
  ] as const) {
    await open(page, id)
    const target = page.locator('.desk[data-lab="' + id + '"] .' + slot + ' .drawing')
    await expect(target).toBeVisible()
    const box = (await target.boundingBox())!
    const plot = simulate(id, defaults(id)).sim[slot]
    const f = frameFor(plot, box.width, box.height)
    await page.mouse.move(box.x + f.px(a), box.y + f.py(b))
    await page.mouse.down()
    await page.mouse.move(box.x + f.px(c), box.y + f.py(d), { steps: 7 })
    await page.mouse.up()
    await expect(page.getByRole('slider', { name: key, exact: true })).toHaveValue(String(value))
  }
})
