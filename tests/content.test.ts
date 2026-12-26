import { expect, it, describe } from 'vitest'
import katex from 'katex'
import { lessons } from '../src/content'
import { defaults, labIds, validated } from '../src/lab/catalog'
import { hashFor, parseHash } from '../src/lab/location'
import { simulate } from '../src/lab/simulate'
import { csv } from '../src/lab/export'
import { theoreticalBer } from '../src/dsp/digital'
describe('中文教学与实验参数', () => {
  it.each(labIds)('%s · 公式排版、例题可复现、自测题与链接完整性', (id) => {
    const entry = lessons[id]
    const { formula, derivation, example, quiz } = entry
    expect(derivation.length).toBeGreaterThanOrEqual(3)
    for (const math of [formula, ...[...derivation, ...example.steps].map((s) => s[1])]) {
      expect(
        katex.renderToString(math, { displayMode: true, throwOnError: true, trust: false }),
      ).toContain('katex-html')
    }
    expect(example.steps.length).toBeGreaterThanOrEqual(2)
    const params = { ...defaults(id), ...example.params }
    expect(validated(id, params)).toEqual(params)
    expect(quiz).toHaveLength(3)
    for (const [q, opts, answer, info] of quiz) {
      expect(new Set(opts).size).toBe(3)
      expect(opts[answer]).toBeTruthy()
      expect(q.length).toBeGreaterThan(8)
      expect(info.length).toBeGreaterThan(8)
    }
    const route = { id, params, tab: 'example' as const, progress: 0.125 }
    expect(parseHash(hashFor(route))).toEqual(route)
  })
  it('例题的已知解析结果与当前仿真生产数据对照', () => {
    const sample = (id: (typeof labIds)[number]) =>
      simulate(id, { ...defaults(id), ...lessons[id].example.params }).sim
    expect(sample('signals').detail.curves[0].y[2]).toBeCloseTo(1)
    const wave = sample('series').main.curves[0]
    expect(wave.y[wave.x.indexOf(0.25)]).toBeCloseTo(52 / (15 * Math.PI), 8)
    expect(sample('z').main.curves[0].y.slice(0, 3)).toEqual([
      1,
      expect.closeTo(0.3, 10),
      expect.closeTo(-0.4, 10),
    ])
    expect(sample('sampling').readings[2][1]).toBe('3 Hz')
    const freq = sample('fft').secondary.curves[0]
    expect(freq.y[freq.x.indexOf(144)]).toBeCloseTo(0.5, 10)
    expect(sample('ofdm').readings[0][1]).toBe('16 点')
    expect(sample('am').readings[2][1]).toBe('24.2%')
    expect(sample('fm').readings[2][1]).toBe('40 Hz')
    expect(sample('rayleigh').readings[2][1]).toBe('22.1%')
    expect(theoreticalBer(2, 6)).toBeCloseTo(0.002388, 6)
    expect(theoreticalBer(2, 6, true)).toBeCloseTo(0.053, 4)
  })
  it('损坏的链接不能向仿真引擎传递非法参数', () => {
    const route = parseHash('#/nonexistent?shape=99&freq=0&view=oops&seed=1e90&t=2')
    expect(route.id).toBe('series')
    expect(route.tab).toBe('lab')
    expect(route.progress).toBeUndefined()
    expect(route.params).toMatchObject({ shape: 2, freq: 0.5, seed: 42 })
  })
  it('CSV 按进度导出动态卷积数据，含中文字段和数值', () => {
    const exp = simulate('convolution', defaults('convolution'))
    const atCenter = csv(exp, 0.5)
    expect(atCenter.startsWith('\uFEFF')).toBe(true)
    expect(atCenter).toContain('"卷积动态演示","翻转与平移","乘积"')
    expect(atCenter).not.toEqual(csv(exp, 0))
  })
})
