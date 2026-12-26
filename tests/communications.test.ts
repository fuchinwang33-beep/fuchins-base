import { describe, it, expect } from 'vitest'
import {
  alphabet,
  bitErrors,
  decide,
  MODES,
  monteCarlo,
  ofdm,
  qFunction,
  spacing,
  theoreticalBer,
  transmit,
} from '../src/dsp/digital'
import { awgn, clarke, eyeDiagram } from '../src/dsp/channels'
import { meanPower, power, range, sum, TAU } from '../src/dsp/math'

describe('通信链路', () => {
  it.each(MODES)('M=%i · 单位平均能量、格雷相邻性、无噪声解调', (m) => {
    const table = alphabet(m)
    expect(new Set(table.map((z) => z.label)).size).toEqual(m)
    expect(sum(table.map(power)) / m).toBeCloseTo(1, 12)
    table.forEach((z, i) => {
      expect(decide(z, m)).toBe(i)
      table.forEach((w, j) => {
        const hamming = z.label.split('').filter((b, p) => w.label[p] !== b).length
        expect(bitErrors(i, j, m)).toBe(hamming)
        if (Math.abs(Math.hypot(w.re - z.re, w.im - z.im) - 2 * spacing(m)) < 1e-9)
          expect(hamming).toBe(1)
      })
    })
    const link = transmit(m, 1024, Infinity, 0, 44)
    expect(link.evm).toBe(0)
    expect(link.ber).toBe(0)
  })
  it('高斯尾概率与独立表值一致', () => {
    expect(qFunction(0)).toBe(0.5)
    expect(qFunction(1)).toBeCloseTo(0.158655253931457, 7)
    expect(qFunction(3)).toBeCloseTo(0.00134989803163, 9)
    expect(qFunction(5)).toBeCloseTo(2.8665157188e-7, 12)
  })
  it.each([2, 4] as const)('M=%i · AWGN 0 dB 表值和相干瑞利闭式解', (m) => {
    expect(theoreticalBer(m, 0)).toBeCloseTo(0.0786496035251426, 7)
    for (const dB of [-4, 0, 1, 3, 6, 8, 12, 20]) {
      const snr = 10 ** (dB / 10)
      expect(theoreticalBer(m, dB, true)).toBeCloseTo((1 - Math.sqrt(snr / (snr + 1))) / 2, 12)
    }
  })
  it('16QAM 符合含跨区判决的精确式', () => {
    for (const db of [-6, -2, 0, 5, 9]) {
      const a = Math.sqrt(0.8 * 10 ** (db / 10))
      expect(theoreticalBer(16, db)).toBeCloseTo(
        0.75 * qFunction(a) + 0.5 * qFunction(3 * a) - 0.25 * qFunction(5 * a),
        12,
      )
    }
  })
  for (const rayleigh of [false, true]) {
    it.each(MODES)('M=%i · 理论与固定种子蒙特卡洛相符（瑞利 ' + rayleigh + '）', (m) => {
      for (const eb of [-3, 3, 6]) {
        const p = theoreticalBer(m, eb, rayleigh)
        const s = monteCarlo(m, eb, 90000, 1234, rayleigh)
        expect(Math.abs(s.ber - p)).toBeLessThan(5 * Math.sqrt((p * (1 - p)) / 90000))
      }
    })
  }
  it.each([0, 4, 16])('OFDM · CP=%i 无噪声链路、尾部复制、直接 IDFT', (cp) => {
    const n = 64
    const { bins, time, recovered, extended, evm } = ofdm(n, 16, cp, Infinity, 0, 19)
    expect(evm).toBeLessThan(1e-12)
    expect(extended.slice(0, cp)).toEqual(time.slice(n - cp))
    time.forEach((x, i) => {
      const reference =
        sum(
          bins.map((z, k) => z.re * Math.cos((TAU * k * i) / n) - z.im * Math.sin((TAU * k * i) / n)),
        ) / Math.sqrt(n)
      expect(x.re).toBeCloseTo(reference, 10)
      expect(recovered[i].im).toBeCloseTo(bins[i].im, 12)
    })
  })
  it('整倍子载波频偏产生循环移位', () => {
    const block = ofdm(64, 4, 8, Infinity, 1, 45)
    block.bins.forEach((z, i) => {
      const out = block.recovered[(i + 1) % 64]
      expect(z.re).toBeCloseTo(out.re, 11)
      expect(z.im).toBeCloseTo(out.im, 11)
    })
  })
})

describe('信道和眼图', () => {
  it('AWGN 均值、方差和实测信噪比符合预期', () => {
    const x = range(65536, (i) => Math.sin(0.7 * i))
    const { noise, sigma } = awgn(x, 12, 12)
    expect(Math.abs(sum(noise) / x.length)).toBeLessThan(0.005)
    expect(meanPower(noise) / sigma ** 2).toBeCloseTo(1, 1)
    expect(Math.abs(10 * Math.log10(meanPower(x) / meanPower(noise)) - 12)).toBeLessThan(0.12)
  })
  it('瑞利包络的矩与深衰落概率符合理论', () => {
    const { envelope: r } = clarke(65536, 1024, 80, 64, 24)
    expect(Math.abs(meanPower(r) - 1)).toBeLessThan(0.04)
    expect(Math.abs(sum(r) / r.length - Math.sqrt(Math.PI) / 2)).toBeLessThan(0.03)
    expect(Math.abs(r.filter((v) => v < 0.5).length / r.length - (1 - Math.exp(-0.25)))).toBeLessThan(
      0.015,
    )
  })
  it('理想眼图中心无串扰，一个符号延时的回波产生确定的偏移', () => {
    const { traces, levels } = eyeDiagram(200, 32, 0.35, Infinity, 0, 99)
    const actual = eyeDiagram(200, 32, 0.35, Infinity, 0.3, 99)
    traces.forEach((t, i) => {
      expect(t[32]).toBeCloseTo(levels[i], 12)
      if (i > 0) expect(actual.traces[i][32]).toBeCloseTo(levels[i] + 0.3 * levels[i - 1], 12)
    })
  })
})

import { digitalLab } from '../src/lab/transmission'
import { defaults } from '../src/lab/catalog'

it('QPSK 带通发送谱由 128 个独立符号得到，与逐点复指数投影一致', () => {
  const p = defaults('qpsk')
  const s = digitalLab(p, 4)
  const data = transmit(4, 128, p.eb, 0, p.seed).tx
  const n = 4096
  const spectrum = s.secondary.curves[0]
  for (const bin of [40, 160, 347, 383, 384, 389, 411, 480, 520]) {
    let re = 0,
      im = 0,
      total = 0
    for (let i = 0; i < n; i++) {
      const sym = data[i >> 5]
      const win = Math.sin((Math.PI * i) / (n - 1)) ** 2
      const value = win * Math.cos((TAU * p.cycles * i) / 32 + Math.atan2(sym.im, sym.re))
      re += value * Math.cos((-TAU * bin * i) / n)
      im += value * Math.sin((-TAU * bin * i) / n)
      total += win
    }
    expect(spectrum.y[bin]).toBeCloseTo((2 * Math.hypot(re, im)) / total, 10)
  }
})

describe('OFDM 双径信道与前缀保护', () => {
  it.each([32, 64, 128, 256])('N=%i · 前缀不足时保留跨块干扰，足够长时逐载波均衡恢复', (n) => {
    const short = ofdm(n, 16, n / 8, Infinity, 0, 401, 2)
    const exact = ofdm(n, 16, n / 4, Infinity, 0, 401, 2)
    const longer = ofdm(n, 16, n / 2, Infinity, 0, 401, 2)
    const uneq = ofdm(n, 16, n / 4, Infinity, 0, 401, 1)
    expect(short.evm).toBeGreaterThan(0.04)
    expect(exact.evm).toBeLessThan(1e-12)
    expect(longer.evm).toBeLessThan(1e-12)
    expect(uneq.evm).toBeCloseTo(0.6, 10)
    expect(uneq.recovered[0].re).toBeCloseTo(uneq.bins[0].re * 1.6, 10)
    expect(uneq.recovered[2].im).toBeCloseTo(uneq.bins[2].im * 0.4, 10)
  })
  it('平坦信道下前缀长度不改变有效符号和噪声实现', () => {
    expect(ofdm(64, 4, 0, 14, 0.2, 78).recovered).toEqual(ofdm(64, 4, 16, 14, 0.2, 78).recovered)
  })
})
