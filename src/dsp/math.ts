export const TAU = 2 * Math.PI
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
export const rad = (degrees: number) => (degrees * Math.PI) / 180
export const range = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i))
export function span(a: number, b: number, n = 1201) {
  return range(n, (i) => a + ((b - a) * i) / (n - 1))
}
export const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
export const meanPower = (xs: number[]) => xs.reduce((s, x) => s + x * x, 0) / xs.length
export const peak = (xs: number[]) =>
  xs.reduce((m, x) => (Number.isFinite(x) ? Math.max(m, Math.abs(x)) : m), 0)
export const sinc = (x: number) => (Math.abs(x) < 1e-10 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x))
export const db = (magnitude: number, floor = -100) =>
  Math.max(floor, 20 * Math.log10(Math.abs(magnitude)))
export type Complex = { re: number; im: number }
export const polar = (r: number, a: number): Complex => ({ re: r * Math.cos(a), im: r * Math.sin(a) })
export const power = (z: Complex) => z.re * z.re + z.im * z.im
export function rotate(z: Complex, a: number): Complex {
  const c = Math.cos(a),
    s = Math.sin(a)
  return { re: z.re * c - z.im * s, im: z.re * s + z.im * c }
}

// Seeded Mulberry32 stream. Identical noise draws make slider comparisons reproducible.
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
export function normal(seed: number) {
  const u = rng(seed)
  let spare: number | undefined
  return () => {
    if (spare !== undefined) {
      const x = spare
      spare = undefined
      return x
    }
    const r = Math.sqrt(-2 * Math.log(1 - u()))
    const a = TAU * u()
    spare = r * Math.sin(a)
    return r * Math.cos(a)
  }
}

export function histogram(samples: number[], min: number, max: number, n: number) {
  const w = (max - min) / n
  const counts = Array<number>(n).fill(0)
  for (const value of samples) {
    const index = Math.floor((value - min) / w)
    if (index >= 0 && index < n) counts[index]++
  }
  return { x: range(n, (i) => min + (i + 0.5) * w), y: counts.map((c) => c / (samples.length * w)) }
}
