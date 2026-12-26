import { describe, expect, it } from 'vitest'
import { pulseMagnitude, pulseConvolution } from '../src/dsp/fourier'
import { defaults } from '../src/lab/catalog'
import { convolutionFrame, convolution } from '../src/lab/waves'
import { frameFor, tickLabel } from '../src/charts/geometry'
import { parseHash } from '../src/lab/location'
import { simulate } from '../src/lab/simulate'
import { lessons } from '../src/content'

describe('非对称脉冲的独立参考积分', () => {
  const refPulse = (shape: number, u: number, T: number) => {
    if (shape === 0) return +(Math.abs(u) < T / 2)
    if (shape === 1) return Math.max(0, 1 - Math.abs(u) / T)
    return u < -T || u > T ? 0 : (u + T) / (2 * T)
  }
  it.each([0, 1, 2])('翻转斜坡与形状 %i 的卷积遍历支撑区间', (shape) => {
    const params = { ...defaults('convolution'), a: 1.2, b: 0.7, xshape: shape, hshape: 2 }
    const { main, clock } = convolution(params)
    const step = 1e-4
    for (const t of [-1.3, -0.4, 0, 0.16, 0.25, 0.55, 1.1, 1.6]) {
      let integral = 0
      for (let j = 0; j < 24000; j++) {
        const u = (j + 0.5) * step - 1.2
        integral += step * refPulse(shape, u, 1.2) * refPulse(2, t - u, 0.7)
      }
      expect(pulseConvolution(t, 1.2, 0.7, shape, 2)).toBeCloseTo(integral, 7)
      expect(pulseConvolution(t, 0.7, 1.2, 2, shape)).toBeCloseTo(integral, 7)
    }
    for (const t of [clock.min, 0, clock.max]) {
      const [, h] = convolutionFrame(params, t)
      expect(main.x.min).toBeLessThan(t - 0.7)
      expect(main.x.max).toBeGreaterThan(t + 0.7)
      expect(h.x.every((v, i) => i === 0 || v > h.x[i - 1])).toBe(true)
      const nonzero = h.y.filter((y) => y > 0)
      expect(nonzero[0]).toBeCloseTo(1, 7)
      expect(nonzero.at(-1)).toBeCloseTo(0, 7)
    }
  })
  it.each([0, 1e-8, 0.35, 1, 2.75, -4])('斜坡频谱与复指数投影一致 · f = %f', (f) => {
    const w = 1.3
    const delta = (2 * w) / 50000
    let re = 0,
      im = 0
    for (let i = 0; i < 50000; i++) {
      const t = -w + (i + 0.5) * delta
      const q = refPulse(2, t, w) * delta
      re += q * Math.cos(2 * Math.PI * f * t)
      im -= q * Math.sin(2 * Math.PI * f * t)
    }
    expect(pulseMagnitude(2, f, w)).toBeCloseTo(Math.hypot(re, im), 7)
  })
})

describe('例题联动与仪器坐标', () => {
  it('按典型例题的时刻暂停，并选中目标数字符号', () => {
    const observed = (id: keyof typeof lessons) => {
      const ex = lessons[id].example
      const sim = simulate(id, { ...defaults(id), ...ex.params }).sim
      const { min, max } = sim.clock
      const t = min + (max - min) * ex.progress!
      return { t, symbol: sim.detail.symbols?.[Math.floor(t)] }
    }
    expect(observed('signals').t).toBeCloseTo(2 / 24)
    expect(observed('series').t).toBeCloseTo(0.25)
    expect(observed('convolution').t).toBeCloseTo(1)
    expect(observed('fourier').t).toBeCloseTo(0.25)
    expect(observed('z').t).toBeCloseTo(2)
    expect(observed('qpsk').symbol?.sent.label).toBe('10')
    expect(observed('qam16').symbol?.sent.label).toBe('1011')
    expect(observed('eye').t).toBeCloseTo(0)
  })
  it('BER 半对数坐标双向可逆，BPSK 也有独立对比曲线', () => {
    const { sim } = simulate('ber', { ...defaults('ber'), mode: 0, compare: 1 })
    const f = frameFor(sim.main, 710, 280, 4, 0.84)
    expect(sim.main.curves[1].name).toBe('16QAM 理论')
    expect(f.uy(f.py(0.0015))).toBeCloseTo(0.0015, 10)
    expect(f.ux(f.px(13))).toBeCloseTo(13)
    expect(tickLabel(15000)).not.toBe(tickLabel(20000))
  })
  it('移动 FFT 谱峰时频率与像素的对应关系不受纵轴自动缩放影响', () => {
    const samples = [60, 62, 68, 82, 90, 91, 96, 101].map(
      (f1) => simulate('fft', { ...defaults('fft'), f1 }).sim.secondary,
    )
    expect(new Set(samples.map((p) => p.y.max)).size).toBeGreaterThan(1)
    const px = frameFor(samples[0], 355, 190).px(60)
    for (const plot of samples) expect(frameFor(plot, 355, 190).ux(px)).toBeCloseTo(60, 10)
  })
  it('非法开关值在量化之后仍会留下一条可见波形', () => {
    const { params } = parseHash('#/signals?analog=-1&samples=-1')
    expect(params.analog + params.samples).toBeGreaterThan(0)
  })
})
