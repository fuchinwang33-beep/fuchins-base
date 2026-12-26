import { fft } from './fourier'
import { normal, power, range, rng, rotate, TAU, type Complex } from './math'
export const MODES = [2, 4, 16, 64] as const
export type Order = (typeof MODES)[number]
export const modName = (m: number) => (m === 2 ? 'BPSK' : m === 4 ? 'QPSK' : m + 'QAM')
const gray = (i: number) => i ^ (i >> 1)
const countBits = (x: number) => {
  let n = 0
  while (x) {
    n += x & 1
    x >>= 1
  }
  return n
}
export const spacing = (m: Order) => (m === 2 ? 1 : Math.sqrt(3 / (2 * (m - 1))))
const axisLength = (m: Order) => (m === 2 ? 2 : Math.sqrt(m))

// Index increases first along I, then along Q. The actual bit label is Gray coded on each axis.
export function alphabet(m: Order) {
  const l = axisLength(m),
    d = spacing(m),
    bits = Math.log2(l)
  const label = (i: number) => gray(i).toString(2).padStart(bits, '0')
  return Array.from({ length: m }, (_, i) => {
    const a = i % l,
      b = Math.floor(i / l)
    return {
      re: (2 * a + 1 - l) * d,
      im: m === 2 ? 0 : (2 * b + 1 - l) * d,
      label: label(a) + (m === 2 ? '' : label(b)),
    }
  })
}
function slicer(m: Order) {
  const l = axisLength(m),
    scale = 1 / (2 * spacing(m))
  const axis = (x: number) => Math.max(0, Math.min(l - 1, Math.floor(x * scale + l / 2)))
  return (re: number, im: number) => axis(re) + (m === 2 ? 0 : l * axis(im))
}
export function decide(z: Complex, m: Order) {
  return slicer(m)(z.re, z.im)
}
export function bitErrors(a: number, b: number, m: Order) {
  const l = axisLength(m)
  return (
    countBits(gray(a % l) ^ gray(b % l)) + countBits(gray(Math.floor(a / l)) ^ gray(Math.floor(b / l)))
  )
}

// Complementary error function via the Numerical Recipes approximation.
// Relative error below 1.3e-7 for positive arguments. Avoid 1-CDF cancellation.
export function qFunction(x: number): number {
  if (x === 0) return 0.5
  if (x < 0) return 1 - qFunction(-x)
  const z = x / Math.SQRT2,
    t = 1 / (1 + 0.5 * z)
  const poly = [
    0.17087277, -0.82215223, 1.48851587, -1.13520398, 0.27886807, -0.18628806, 0.09678418, 0.37409196,
    1.00002368,
  ]
  return 0.5 * t * Math.exp(-z * z - 1.26551223 + t * poly.reduce((s, v) => s * t + v, 0))
}

// Integrate each decision interval, including jumps over multiple thresholds.
// For coherent flat Rayleigh use E[Q(a |h|)] with E[|h|²]=1.
export function theoreticalBer(m: Order, ebDb: number, rayleigh = false) {
  const l = axisLength(m),
    k = Math.log2(m)
  const a = spacing(m) * Math.sqrt(2 * k * 10 ** (ebDb / 10))
  const tails = range(l - 1, (i) => {
    const x = a * (2 * i + 1),
      root = Math.sqrt(x * x + 2)
    return rayleigh ? 1 / (root * (root + x)) : qFunction(x)
  })
  let errors = 0
  for (let i = 0; i < l; i++) {
    for (let j = 0; j < l; j++) {
      if (i === j) continue
      const dist = Math.abs(i - j)
      const prob = tails[dist - 1] - (j === 0 || j === l - 1 ? 0 : tails[dist])
      errors += prob * countBits(gray(i) ^ gray(j))
    }
  }
  return errors / (l * Math.log2(l))
}

export function monteCarlo(m: Order, ebDb: number, symbols: number, seed: number, rayleigh = false) {
  const rand = rng(seed),
    gaussian = normal(seed + 101),
    fading = rng(seed + 3123)
  const sigma = 1 / Math.sqrt(2 * Math.log2(m) * 10 ** (ebDb / 10))
  const points = alphabet(m),
    slice = slicer(m)
  let errors = 0
  for (let i = 0; i < symbols; i++) {
    const index = Math.floor(m * rand())
    const z = points[index]
    const s = rayleigh ? sigma / Math.sqrt(-Math.log(1 - fading())) : sigma
    const detected = slice(z.re + s * gaussian(), z.im + s * gaussian())
    if (index !== detected) errors += bitErrors(index, detected, m)
  }
  const bits = symbols * Math.log2(m)
  return { errors, bits, ber: errors / bits }
}

export function transmit(
  m: Order,
  n: number,
  ebDb: number,
  phase: number,
  seed: number,
  qGain = 1,
  rayleigh = false,
) {
  const points = alphabet(m),
    rand = rng(seed),
    gaussian = normal(seed + 101),
    fading = rng(seed + 3123)
  const sigma = 1 / Math.sqrt(2 * Math.log2(m) * 10 ** (ebDb / 10))
  const input = range(n, () => Math.floor(m * rand()))
  const tx = input.map((i) => points[i])
  let errorEnergy = 0,
    energy = 0,
    errors = 0
  const output: number[] = []
  const rx = tx.map((z, i) => {
    const w = rotate({ re: z.re, im: z.im * qGain }, phase)
    const s = rayleigh ? sigma / Math.sqrt(-Math.log(1 - fading())) : sigma
    const r = { re: w.re + s * gaussian(), im: w.im + s * gaussian() }
    const detected = decide(r, m)
    output.push(detected)
    errors += bitErrors(detected, input[i], m)
    errorEnergy += (r.re - z.re) ** 2 + (r.im - z.im) ** 2
    energy += power(z)
    return r
  })
  return {
    rx,
    tx,
    input,
    output,
    errors,
    evm: Math.sqrt(errorEnergy / energy),
    ber: errors / (n * Math.log2(m)),
  }
}

export function ofdm(
  n: number,
  m: Order,
  cp: number,
  snrDb: number,
  cfo: number,
  seed: number,
  channel: 0 | 1 | 2 = 0,
) {
  if (cp < 0 || cp > n || !Number.isInteger(cp)) throw new RangeError('循环前缀长度无效')
  const points = alphabet(m),
    rand = rng(seed),
    noise = normal(seed + 131)
  const bins = Array.from({ length: n }, () => points[Math.floor(rand() * m)])
  const time = fft(bins, true).map((z) => ({ re: z.re * Math.sqrt(n), im: z.im * Math.sqrt(n) }))
  const extended = [...time.slice(n - cp), ...time]
  const avg = time.reduce((s, z) => s + power(z), 0) / n
  const papr = 10 * Math.log10(Math.max(...time.map(power)) / avg)
  const sigma = Math.sqrt(avg / (2 * 10 ** (snrDb / 10)))
  // The previous symbol supplies the missing samples if Lcp is too short.
  // Reuse the same noise on the useful part when comparing prefix lengths.
  const delay = n / 4,
    echo = channel ? 0.6 : 0
  const prefixNoise = normal(seed + 173)
  const prev = channel
    ? fft(
        Array.from({ length: n }, () => points[Math.floor(rand() * m)]),
        true,
      ).map((z) => ({ re: z.re * Math.sqrt(n), im: z.im * Math.sqrt(n) }))
    : []
  const received = extended.map((z, i) => {
    const delayed = channel ? (i < delay ? prev[n + i - delay] : extended[i - delay]) : z
    const w = rotate(
      { re: z.re + echo * delayed.re, im: z.im + echo * delayed.im },
      (TAU * cfo * (i - cp)) / n,
    )
    const g = i < cp ? prefixNoise : noise
    return { re: w.re + sigma * g(), im: w.im + sigma * g() }
  })
  const recovered = fft(received.slice(cp)).map((z, k) => {
    const u = z.re / Math.sqrt(n),
      v = z.im / Math.sqrt(n)
    if (channel !== 2) return { re: u, im: v }
    // Perfect channel knowledge: single-tap zero forcing on each subcarrier.
    const angle = (-TAU * k * delay) / n
    const a = 1 + echo * Math.cos(angle),
      b = echo * Math.sin(angle)
    const gain = a * a + b * b
    return { re: (u * a + v * b) / gain, im: (v * a - u * b) / gain }
  })
  const err = recovered.reduce((s, z, i) => s + (z.re - bins[i].re) ** 2 + (z.im - bins[i].im) ** 2, 0)
  return { bins, time, extended, received, recovered, papr, evm: Math.sqrt(err / (n * avg)) }
}
