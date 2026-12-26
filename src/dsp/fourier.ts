import { peak, range, sinc, sum, TAU, type Complex } from './math'

export type Harmonic = { order: number; amplitude: number }

// phase is measured in radians of the fundamental. 0 = square, 1 = triangle, 2 = saw.
export function harmonic(shape: number, index: number, amplitude: number): Harmonic {
  const order = shape === 2 ? index + 1 : index * 2 + 1
  const alternate = index % 2 === 0 ? 1 : -1
  const a = Math.PI * order
  const coefficient = shape === 0 ? 4 / a : shape === 1 ? (8 * alternate) / (a * a) : (2 * alternate) / a
  return { order, amplitude: amplitude * coefficient }
}

export function harmonics(shape: number, count: number, amplitude: number) {
  return Array.from({ length: count }, (_, i) => harmonic(shape, i, amplitude))
}
export function seriesValue(terms: Harmonic[], phase: number) {
  let value = 0
  for (const term of terms) value += term.amplitude * Math.sin(term.order * phase)
  return value
}
export function targetWave(shape: number, angle: number) {
  const s = Math.sin(angle)
  if (shape === 0) return Math.abs(s) < 1e-11 ? 0 : Math.sign(s)
  if (shape === 1) return (2 * Math.asin(s)) / Math.PI
  if (shape === 2) return Math.abs(s) < 1e-11 ? 0 : Math.atan2(s, Math.cos(angle)) / Math.PI
  return s
}

export function pulse(shape: number, t: number, width: number) {
  if (shape === 1) return Math.max(1 - Math.abs(t) / width, 0)
  if (shape === 2) return Math.exp(-Math.PI * (t / width) ** 2)
  return Math.abs(t) <= width / 2 ? 1 : 0
}

// Analytic CTFT with frequencies expressed in Hz, not radians/second.
export function pulseTransform(shape: number, f: number, width: number) {
  const u = f * width
  if (shape === 1) return width * sinc(u) ** 2
  if (shape === 2) return width * Math.exp(-Math.PI * u * u)
  return width * sinc(u)
}

export function convolve(x: number[], h: number[]) {
  if (!x.length || !h.length) return []
  const y = Array<number>(x.length + h.length - 1).fill(0)
  for (let i = 0; i < x.length; i++) {
    for (let j = 0; j < h.length; j++) y[i + j] += x[i] * h[j]
  }
  return y
}

// Convolution uses finite pulses. Mode 2 is a rising ramp on [-T,T],
// with unit peak and area T. Mode 2 in the CTFT lab is instead a Gaussian.
export function compactPulse(shape: number, t: number, width: number) {
  if (shape === 2) return Math.abs(t) <= width ? 0.5 * (1 + t / width) : 0
  return pulse(shape, t, width)
}

export function pulseMagnitude(shape: number, f: number, width: number) {
  if (shape !== 2) return Math.abs(pulseTransform(shape, f, width))
  // The odd part follows from differentiating the transform of the rectangle.
  const x = TAU * f * width
  const derivative =
    Math.abs(x) < 0.001 ? -x / 3 + x ** 3 / 30 : (x * Math.cos(x) - Math.sin(x)) / (x * x)
  return width * Math.hypot(sinc(2 * f * width), derivative)
}

// On each interval the product of two linear pieces has degree <= 2.
// Two-point Gauss quadrature is exact and never samples a jump.
export function pulseConvolution(t: number, a: number, b: number, shapeX: number, shapeH: number) {
  const l = shapeX ? a : a / 2,
    r = shapeH ? b : b / 2
  if (Math.abs(t) >= l + r) return 0
  const breaks = [-l, 0, l, t - r, t, t + r].sort((x, y) => x - y)
  const product = (u: number) => compactPulse(shapeX, u, a) * compactPulse(shapeH, t - u, b)
  let integral = 0
  for (let i = 1; i < breaks.length; i++) {
    const mid = (breaks[i] + breaks[i - 1]) / 2,
      radius = (breaks[i] - breaks[i - 1]) / 2
    const d = radius / Math.sqrt(3)
    integral += radius * (product(mid + d) + product(mid - d))
  }
  return integral
}

// Iterative, in-place radix-2 Cooley–Tukey. Only the inverse carries 1/N.
export function transform(re: number[], im: number[], inverse = false) {
  const n = re.length
  if (!n || (n & (n - 1)) !== 0 || im.length !== n)
    throw new RangeError('FFT 需要等长的实部、虚部，且长度为 2 的整数次幂')
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    while (j & bit) {
      j ^= bit
      bit >>= 1
    }
    j ^= bit
    if (i < j) {
      const r = re[i],
        a = im[i]
      re[i] = re[j]
      im[i] = im[j]
      re[j] = r
      im[j] = a
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2
    const angle = (inverse ? TAU : -TAU) / size
    for (let k = 0; k < half; k++) {
      const c = Math.cos(k * angle),
        s = Math.sin(k * angle)
      for (let i = k; i < n; i += size) {
        const j = i + half
        const r = re[j] * c - im[j] * s,
          a = re[j] * s + im[j] * c
        re[j] = re[i] - r
        im[j] = im[i] - a
        re[i] += r
        im[i] += a
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] /= n
      im[i] /= n
    }
}

export function fft(x: Complex[], inverse = false) {
  const re = x.map((z) => z.re),
    im = x.map((z) => z.im)
  transform(re, im, inverse)
  return re.map((r, i) => ({ re: r, im: im[i] }))
}

export function windowValues(n: number, kind: number) {
  return range(n, (i) => {
    const w = (TAU * i) / (n - 1)
    if (kind === 1) return 0.5 - 0.5 * Math.cos(w)
    if (kind === 2) return 0.54 - 0.46 * Math.cos(w)
    if (kind === 3) return 0.42 - 0.5 * Math.cos(w) + 0.08 * Math.cos(2 * w)
    return 1
  })
}

// Real one-sided amplitude spectrum. Zero padding densifies the axis only.
export function spectrum(
  values: number[],
  fs: number,
  window = 0,
  size = 2 ** Math.ceil(Math.log2(values.length)),
) {
  if (size < values.length) throw new RangeError('FFT 长度小于采样长度')
  const weights = windowValues(values.length, window)
  const gain = sum(weights)
  const re = range(size, (i) => (i < values.length ? weights[i] * values[i] : 0))
  const im = Array<number>(size).fill(0)
  transform(re, im)
  const f = range(Math.floor(size / 2) + 1, (i) => (fs * i) / size)
  const amplitudes = f.map(
    (_, i) => (Math.hypot(re[i], im[i]) * (i === 0 || i === size / 2 ? 1 : 2)) / gain,
  )
  const threshold = peak(amplitudes) * 1e-8
  const phases = f.map((_, i) =>
    amplitudes[i] <= threshold ? NaN : (Math.atan2(im[i], re[i]) * 180) / Math.PI,
  )
  return { f, amplitudes, phases }
}
