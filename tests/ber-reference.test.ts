import { describe, expect, it } from 'vitest'
import { theoreticalBer } from '../src/dsp/digital'

// Independent 8-PAM reference for each coordinate of square 64-QAM.
// Integrate the physical noise PDF in every decision region. It does not
// use the simulator's Q function, fading tail probability or bit mapper.
const labels = ['000', '001', '011', '010', '110', '111', '101', '100']
const levels = [-7, -5, -3, -1, 1, 3, 5, 7]
const bounds = [-Infinity, -6, -4, -2, 0, 2, 4, 6, Infinity]

function integrateNoise(lo: number, hi: number, rayleigh: boolean) {
  // Map z = tan(u) to a finite interval. For Rayleigh, z = g / |h|,
  // g ~ N(0,1) and E|h|² = 1 give p(z) = (2+z²)^(-3/2).
  const a = Math.atan(lo),
    b = Math.atan(hi)
  const pdf = (u: number) => {
    const c = Math.cos(u)
    if (rayleigh) return c / (1 + c * c) ** 1.5
    return Math.exp(-0.5 * Math.tan(u) ** 2) / (Math.sqrt(2 * Math.PI) * c * c)
  }
  const n = 512,
    h = (b - a) / n
  let sum = pdf(a) + pdf(b)
  for (let j = 1; j < n; j++) sum += (j % 2 === 0 ? 2 : 4) * pdf(a + j * h)
  return (sum * h) / 3
}

function reference(db: number, rayleigh: boolean) {
  // Per-symbol energy in these unscaled levels is 2*mean(level²).
  const Es = (2 * levels.reduce((sum, v) => sum + v * v, 0)) / levels.length
  const sigma = Math.sqrt(Es / (2 * 6 * 10 ** (db / 10)))
  let risk = 0
  for (const [i, level] of levels.entries()) {
    for (const [j, label] of labels.entries()) {
      if (i === j) continue
      const weight = Array.from(label).filter((bit, b) => bit !== labels[i][b]).length
      const mass = integrateNoise((bounds[j] - level) / sigma, (bounds[j + 1] - level) / sigma, rayleigh)
      risk += mass * weight
    }
  }
  return risk / (8 * 3)
}

describe('64QAM 理论误码率的独立概率密度积分', () => {
  for (const fading of [false, true]) {
    it.each([-2, 0, 3, 6, 10, 14, 16])((fading ? '相干瑞利' : 'AWGN') + ' · %i dB', (db) => {
      const value = reference(db, fading)
      expect(Math.abs(theoreticalBer(64, db, fading) / value - 1)).toBeLessThan(3e-7)
    })
  }
})
