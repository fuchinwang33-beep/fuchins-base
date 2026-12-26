import { convolve, windowValues } from './fourier'
import { range, sinc, sum, TAU } from './math'

// Signed representative in [-fs/2, fs/2). At Nyquist the samples retain
// only the sine's quadrature component, just as they do at DC.
export const aliasFrequency = (f: number, fs: number) => f - fs * Math.floor(f / fs + 0.5)
export function reconstructedSine(t: number, f: number, fs: number, phase: number) {
  const alias = aliasFrequency(f, fs)
  if (Math.abs(Math.abs(alias) - fs / 2) < 1e-10) return Math.sin(phase) * Math.cos(Math.PI * fs * t)
  return Math.sin(TAU * alias * t + phase)
}

export function laplaceImpulse(t: number, sigma: number, omega: number, zero: number) {
  if (t < 0) return 0
  return Math.exp(sigma * t) * (Math.cos(omega * t) + (sigma - zero) * t * sinc((omega * t) / Math.PI))
}
export function laplaceMagnitude(w: number, sigma: number, omega: number, zero: number) {
  const den = Math.hypot(sigma ** 2 + omega ** 2 - w ** 2, 2 * sigma * w)
  return den < 1e-12 ? Infinity : Math.hypot(w, zero) / den
}

export function zImpulse(n: number, r: number, theta: number, b: number) {
  const a = 2 * r * Math.cos(theta)
  const h: number[] = []
  for (let k = 0; k < n; k++) {
    h.push((k === 0 ? 1 : k === 1 ? -b : 0) + a * (h[k - 1] ?? 0) - r * r * (h[k - 2] ?? 0))
  }
  return h
}
export function zMagnitude(w: number, r: number, theta: number, b: number) {
  const a = 2 * r * Math.cos(theta)
  const den = Math.hypot(
    1 - a * Math.cos(w) + r * r * Math.cos(2 * w),
    a * Math.sin(w) - r * r * Math.sin(2 * w),
  )
  return den < 1e-12 ? Infinity : Math.hypot(1 - b * Math.cos(w), b * Math.sin(w)) / den
}

// Windowed-sinc linear-phase FIR. Even order keeps an integer group delay.
export function fir(order: number, cutoff: number, fs: number, highPass: boolean, window: number) {
  if (order % 2 !== 0 || order < 2 || cutoff <= 0 || cutoff >= fs / 2)
    throw new RangeError('滤波器阶数或截止频率无效')
  const weights = windowValues(order + 1, window)
  const mid = order / 2
  const raw = weights.map((w, i) => {
    const low = ((2 * cutoff) / fs) * sinc((2 * cutoff * (i - mid)) / fs)
    return w * (highPass ? Number(i === mid) - low : low)
  })
  const gain = sum(raw.map((v, i) => (highPass ? v * (-1) ** (i - mid) : v)))
  return raw.map((v) => v / gain)
}
export function response(h: number[], w: number) {
  let re = 0,
    im = 0
  for (let i = 0; i < h.length; i++) {
    re += h[i] * Math.cos(i * w)
    im -= h[i] * Math.sin(i * w)
  }
  return Math.hypot(re, im)
}
export function compensatedOutput(h: number[], fs: number, n: number, input: (t: number) => number) {
  const mid = (h.length - 1) / 2
  const x = range(n + 2 * mid, (i) => input((i - mid) / fs))
  return convolve(x, h).slice(2 * mid, 2 * mid + n)
}

export function am(t: number, fc: number, fm: number, depth: number) {
  return (1 + depth * Math.cos(TAU * fm * t)) * Math.cos(TAU * fc * t)
}
export function fmPhase(t: number, fc: number, fm: number, deviation: number) {
  return TAU * fc * t + (deviation / fm) * Math.sin(TAU * fm * t)
}

export function raisedCosine(t: number, beta: number) {
  if (beta === 0) return sinc(t)
  if (Math.abs(Math.abs(2 * beta * t) - 1) < 1e-7) return (Math.PI / 4) * sinc(1 / (2 * beta))
  return (sinc(t) * Math.cos(Math.PI * beta * t)) / (1 - (2 * beta * t) ** 2)
}
