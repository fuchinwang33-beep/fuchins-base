import { type LabId, type Params, validated } from './catalog'
import type { Experiment, Simulation } from './plots'
import { analog, filterLab, poles } from './systems'
import { berLab, digitalLab, eyeLab, noiseLab, ofdmLab, rayleighLab } from './transmission'
import { convolution, ctft, fftLab, sampled, series } from './waves'

export const experiments: Record<LabId, (p: Params) => Simulation> = {
  signals: (p) => sampled(p, false),
  convolution,
  series,
  fourier: ctft,
  fft: fftLab,
  laplace: (p) => poles(p, false),
  z: (p) => poles(p, true),
  sampling: (p) => sampled(p, true),
  filter: filterLab,
  am: (p) => analog(p, false),
  fm: (p) => analog(p, true),
  bpsk: (p) => digitalLab(p, 2),
  qpsk: (p) => digitalLab(p, 4),
  qam16: (p) => digitalLab(p, 16),
  qam64: (p) => digitalLab(p, 64),
  ofdm: ofdmLab,
  awgn: noiseLab,
  rayleigh: rayleighLab,
  constellation: (p) => digitalLab(p),
  eye: eyeLab,
  ber: berLab,
}
export function simulate(id: LabId, input: Params): Experiment {
  const params = validated(id, input)
  const sim = experiments[id](params)
  return { id, params, sim }
}
export interface Job {
  id: LabId
  params: Params
  version: number
}
export interface Reply {
  result?: Experiment
  error?: string
  version: number
}
export function compute({ id, params, version }: Job): Reply {
  try {
    return { version, result: simulate(id, params) }
  } catch (e) {
    return { version, error: e instanceof Error ? e.message : '仿真计算失败' }
  }
}
