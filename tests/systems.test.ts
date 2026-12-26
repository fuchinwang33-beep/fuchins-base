import { describe, it, expect } from 'vitest'
import {
  am,
  aliasFrequency,
  reconstructedSine,
  fir,
  response,
  compensatedOutput,
  laplaceMagnitude,
  laplaceImpulse,
  zMagnitude,
  zImpulse,
  fmPhase,
  raisedCosine,
} from '../src/dsp/systems'
import { range, TAU } from '../src/dsp/math'
import { spectrum } from '../src/dsp/fourier'

describe('采样和系统', () => {
  it.each([3, 5, 6, 7, 8, 10, 11, 15, 21, 30])('f=%i Hz · 重建波与所有采样值重合', (f) => {
    const fs = 10,
      phase = 0.63
    expect(Math.abs(aliasFrequency(f, fs))).toBeLessThanOrEqual(fs / 2)
    for (const n of range(21, (i) => i - 10)) {
      expect(reconstructedSine(n / fs, f, fs, phase)).toBeCloseTo(
        Math.sin((TAU * f * n) / fs + phase),
        11,
      )
    }
  })
  it('混叠后负频率保留相位反转', () => {
    expect(aliasFrequency(7, 10)).toBe(-3)
    expect(reconstructedSine(0.08, 7, 10, 0)).toBeCloseTo(-Math.sin(TAU * 3 * 0.08), 12)
    expect(reconstructedSine(0.03, 5, 10, 0)).toBeCloseTo(0, 12)
  })
  it.each([0, 1, 2.5, 4.5, 7])('ω=%f 时 h(t) 直接积分与 H(jω) 一致', (w) => {
    const step = 0.0005
    let re = 0,
      im = 0
    for (let t = step / 2; t < 25; t += step) {
      const h = laplaceImpulse(t, -1.1, 2.5, -3)
      re += step * h * Math.cos(w * t)
      im -= step * h * Math.sin(w * t)
    }
    expect(Math.hypot(re, im)).toBeCloseTo(laplaceMagnitude(w, -1.1, 2.5, -3), 6)
  })
  it.each([0, Math.PI / 4, 1.8, Math.PI])('ω=%f 时 h[n] 的 DTFT 等于 H(e^jω)', (w) => {
    const h = zImpulse(400, 0.8, Math.PI / 4, 0.4)
    expect(response(h, w)).toBeCloseTo(zMagnitude(w, 0.8, Math.PI / 4, 0.4), 10)
    expect(h[0]).toBe(1)
    expect(h[1]).toBeCloseTo(2 * 0.8 * Math.cos(Math.PI / 4) - 0.4, 10)
  })
  it('虚轴或单位圆上极点处发散', () => {
    expect(zMagnitude(1.1, 1, 1.1, 0.8)).toEqual(Infinity)
    expect(laplaceMagnitude(2, 0, 2, -1)).toEqual(Infinity)
  })
})

describe('滤波与调制', () => {
  it.each([false, true])('FIR 线性相位、通带增益和独立稳态响应 highPass=%s', (hp) => {
    const h = fir(64, 128, 1024, hp, 2)
    expect(response(h, hp ? Math.PI : 0)).toBeCloseTo(1, 12)
    expect(response(h, hp ? 0 : Math.PI)).toBeLessThan(0.005)
    h.forEach((v, i) => expect(v).toBeCloseTo(h[64 - i], 12))
    const freq = hp ? 320 : 80
    const input = (t: number) => 1.3 * Math.cos(TAU * freq * t + 0.2)
    const out = compensatedOutput(h, 1024, 128, input)
    const amplitude = response(h, (TAU * freq) / 1024)
    out.forEach((v, i) => expect(v).toBeCloseTo(amplitude * input(i / 1024), 11))
  })
  it('AM 仅含载波及两根边带', () => {
    const x = range(1024, (i) => am(i / 1024, 120, 15, 0.75))
    const { amplitudes: a } = spectrum(x, 1024)
    a.forEach((v, i) => expect(v).toBeCloseTo(i === 120 ? 1 : i === 105 || i === 135 ? 0.375 : 0, 10))
  })
  it('FM 相位数值导数对应瞬时频率', () => {
    const dt = 1e-6
    for (const t of [0, 0.012, 0.044, 0.18]) {
      const f = (fmPhase(t + dt, 180, 12, 48) - fmPhase(t - dt, 180, 12, 48)) / (2 * dt * TAU)
      expect(f).toBeCloseTo(180 + 48 * Math.cos(TAU * 12 * t), 6)
    }
  })
  it.each([0, 0.25, 0.5, 0.7, 1])('升余弦 α=%f · 奈奎斯特零点与可去奇点极限', (beta) => {
    for (let k = -6; k <= 6; k++) expect(raisedCosine(k, beta)).toBeCloseTo(Number(k === 0), 12)
    if (beta > 0) {
      const t = 1 / (2 * beta)
      expect(raisedCosine(t, beta)).toBeCloseTo(
        (raisedCosine(t + 1e-5, beta) + raisedCosine(t - 1e-5, beta)) / 2,
        8,
      )
    }
  })
})
