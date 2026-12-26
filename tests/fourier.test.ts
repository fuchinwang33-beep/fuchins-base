import { describe, it, expect } from 'vitest'
import {
  convolve,
  fft,
  harmonics,
  pulse,
  pulseConvolution,
  pulseTransform,
  seriesValue,
  spectrum,
  targetWave,
  transform,
} from '../src/dsp/fourier'
import { meanPower, range, rng, TAU, type Complex } from '../src/dsp/math'

// Direct matrix summation, independent of the radix-2 butterfly code.
function dft(x: Complex[], sign = -1) {
  return x.map((_, k) =>
    x.reduce(
      (z, v, i) => {
        const angle = (sign * 2 * Math.PI * k * i) / x.length
        return {
          re: z.re + v.re * Math.cos(angle) - v.im * Math.sin(angle),
          im: z.im + v.re * Math.sin(angle) + v.im * Math.cos(angle),
        }
      },
      { re: 0, im: 0 },
    ),
  )
}
function integrate(f: (u: number) => number, a: number, b: number, n = 32768) {
  let s = 0
  for (let i = 0; i < n; i++) s += f(a + ((i + 0.5) * (b - a)) / n)
  return (s * (b - a)) / n
}

describe('傅里叶级数与变换', () => {
  it.each([0, 1, 2])('波形 %i · 与独立正弦投影积分一致', (shape) => {
    const terms = harmonics(shape, 9, 1.3)
    for (const { order, amplitude } of terms) {
      const bn = integrate(
        (u) => (1.3 * targetWave(shape, u) * Math.sin(order * u)) / Math.PI,
        -Math.PI,
        Math.PI,
      )
      expect(bn).toBeCloseTo(amplitude, 6)
    }
    expect(seriesValue(terms, 0)).toBe(0)
    expect(seriesValue(harmonics(shape, 500, 1), 0.7)).toBeCloseTo(targetWave(shape, 0.7), 2)
  })
  it.each([0, 1, 2])('脉冲 %i · CTFT 与独立数值积分一致', (shape) => {
    for (const f of [0, 0.43, 1.75, 3]) {
      const integral = integrate((t) => pulse(shape, t, 1.5) * Math.cos(TAU * f * t), -6, 6)
      expect(pulseTransform(shape, f, 1.5)).toBeCloseTo(integral, 6)
    }
  })
  it('矩形卷积为梯形，单位三角形的自卷积峰值为 2/3', () => {
    for (const t of [-2, -1.3, -0.5, 0, 0.3, 1, 1.5, 2]) {
      expect(pulseConvolution(t, 1, 2, 0, 0)).toBeCloseTo(
        Math.max(0, Math.min(1, 1.5 - Math.abs(t))),
        12,
      )
    }
    expect(pulseConvolution(0, 1, 1, 1, 1)).toBeCloseTo(2 / 3, 12)
  })
  it.each([
    [0, 1],
    [1, 0],
    [1, 1],
  ])('卷积形状 %i 与 %i · 交换律和直接积分', (sx, sh) => {
    for (const t of [-1, -0.25, 0.125, 0.75]) {
      const v = pulseConvolution(t, 1.25, 0.75, sx, sh)
      expect(v).toBeCloseTo(pulseConvolution(t, 0.75, 1.25, sh, sx), 12)
      expect(v).toBeCloseTo(
        integrate((u) => pulse(sx, u, 1.25) * pulse(sh, t - u, 0.75), -2, 2),
        7,
      )
    }
  })
  it('离散卷积支持负值和空序列', () => {
    expect(convolve([1, 2, 3], [1, -1])).toEqual([1, 1, 1, -3])
    expect(convolve([], [1, 2])).toEqual([])
  })
})

describe('FFT', () => {
  it.each([1, 2, 4, 8, 32, 128])('N=%i · 直接 DFT、Parseval、逆变换', (n) => {
    const rand = rng(n)
    const x = Array.from({ length: n }, () => ({ re: rand() * 2 - 1, im: rand() * 2 - 1 }))
    const ref = dft(x)
    const out = fft(x)
    const recovered = fft(out, true)
    for (let k = 0; k < n; k++) {
      expect(out[k].re).toBeCloseTo(ref[k].re, 10)
      expect(out[k].im).toBeCloseTo(ref[k].im, 10)
      expect(recovered[k].re).toBeCloseTo(x[k].re, 12)
      expect(recovered[k].im).toBeCloseTo(x[k].im, 12)
    }
    const energy = (a: Complex[]) => a.reduce((s, z) => s + z.re * z.re + z.im * z.im, 0)
    expect(energy(out) / n).toBeCloseTo(energy(x), 10)
  })
  it('单边谱正确标定直流、普通频点和奈奎斯特分量', () => {
    const x = range(128, (i) => -1 + 3 * Math.sin((TAU * i * 15) / 128) + 2 * (-1) ** i)
    const { amplitudes: a, phases } = spectrum(x, 128)
    expect(a[0]).toBeCloseTo(1, 12)
    expect(a[15]).toBeCloseTo(3, 12)
    expect(phases[15]).toBeCloseTo(-90, 10)
    expect(a[64]).toBeCloseTo(2, 12)
    expect(meanPower(x)).toBeCloseTo(9.5, 12)
  })
  it.each([0, 1, 2, 3])('窗函数 %i 的相干增益补偿及零填充', (window) => {
    expect(
      spectrum(
        range(256, () => 1.25),
        256,
        window,
        512,
      ).amplitudes[0],
    ).toBeCloseTo(1.25, 12)
  })
  it('拒绝无效维数', () => {
    expect(() => transform([1], [1, 2])).toThrow()
    expect(() => transform([1, 2, 3], [1, 2, 3])).toThrow()
    expect(() => fft([])).toThrow()
  })
})
