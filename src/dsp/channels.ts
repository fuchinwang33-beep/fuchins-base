import { meanPower, normal, polar, range, rng, TAU } from './math'
import { raisedCosine } from './systems'

export function awgn(input: number[], snrDb: number, seed: number) {
  const sigma = Math.sqrt(meanPower(input) * 10 ** (-snrDb / 10))
  const gaussian = normal(seed)
  const noise = input.map(() => sigma * gaussian())
  const output = input.map((x, i) => x + noise[i])
  return { noise, output, sigma }
}

// Isotropic scattering approximation, independent phases, a small random angle
// offset per sector to avoid duplicating opposite Doppler components.
export function clarke(n: number, fs: number, fd: number, paths: number, seed: number) {
  const rand = rng(seed)
  const re = Array<number>(n).fill(0),
    im = Array<number>(n).fill(0)
  for (let i = 0; i < paths; i++) {
    const angle = (TAU * (i + rand())) / paths
    const step = polar(1, (TAU * fd * Math.cos(angle)) / fs)
    const initial = polar(1 / Math.sqrt(paths), TAU * rand())
    let r = initial.re,
      s = initial.im
    for (let k = 0; k < n; k++) {
      re[k] += r
      im[k] += s
      const next = r * step.re - s * step.im
      s = r * step.im + s * step.re
      r = next
    }
  }
  return { re, im, envelope: re.map((x, i) => Math.hypot(x, im[i])) }
}

// A finite-span overall raised-cosine pulse, with a delayed echo for controlled ISI.
export function eyeDiagram(
  symbols: number,
  sps: number,
  beta: number,
  snrDb: number,
  echo: number,
  seed: number,
) {
  const rand = rng(seed),
    noise = normal(seed + 218)
  const span = 8
  const data = range(symbols + 2 * span + 4, () => (rand() < 0.5 ? -1 : 1))
  const kernel = range(2 * span * sps + 1, (k) => raisedCosine(k / sps - span, beta))
  const shaped = range((symbols + 3) * sps + 1, (i) => {
    const symbol = Math.floor(i / sps)
    const phase = i % sps
    let y = 0
    for (let j = 0; j <= 2 * span; j++) {
      y += (kernel[j * sps + phase] ?? 0) * data[symbol + 2 * span - j]
    }
    return y
  })
  const sigma = 10 ** (-snrDb / 20)
  const received = shaped.map((v, i) => v + echo * (shaped[i - sps] ?? 0) + sigma * noise())
  const traces = Array.from({ length: symbols }, (_, i) =>
    received.slice((i + 1) * sps, (i + 3) * sps + 1),
  )
  const levels = range(symbols, (i) => data[i + span + 2])
  return { traces, levels, received: received.slice(sps) }
}
