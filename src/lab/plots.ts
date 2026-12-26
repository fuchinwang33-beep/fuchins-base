import { peak, type Complex } from '../dsp/math'
import type { LabId, Params } from './catalog'

export type Color = 'cyan' | 'orange' | 'purple' | 'blue' | 'green' | 'pink' | 'muted'
export type Mark =
  | 'line'
  | 'dashed'
  | 'stem'
  | 'dots'
  | 'cloud'
  | 'bar'
  | 'ring'
  | 'cross'
  | 'step'
  | 'trace'
  | 'component'
  | 'lineDots'
export interface Curve {
  name: string
  x: number[]
  y: number[]
  color: Color
  mark: Mark
  fill?: boolean
  hideLabel?: boolean
  faint?: boolean
}
export interface Axis {
  min: number
  max: number
  label: string
  step?: number
  log?: boolean
  ticks?: number[]
}
export type PlotKind =
  | 'signal'
  | 'frequency'
  | 'phasor'
  | 'complex'
  | 'constellation'
  | 'histogram'
  | 'convolution'
  | 'eye'
  | 'ber'
  | 'samples'
  | 'response'
export interface Plot {
  title: string
  kind: PlotKind
  x: Axis
  y: Axis
  curves: Curve[]
  // Synchronise a time-domain probe to the same animation even across plots.
  probe?: boolean
  band?: { from: number; to: number; label: string }
  vLine?: number
  hLine?: number
  opening?: { lo: number; hi: number; x: number }
  fixedAspect?: boolean
  symbols?: { sent: Complex & { label: string }; received: Complex; decision: string }[]
  caption?: string
}
export type Reading = [label: string, value: string]
export interface Simulation {
  main: Plot
  secondary: Plot
  detail: Plot
  clock: { min: number; max: number; unit: string; step: number }
  readings: Reading[]
  note: string
}
export type Experiment = { id: LabId; params: Params; sim: Simulation }
export const axis = (min: number, max: number, label = '', step?: number): Axis => ({
  min,
  max,
  label,
  step,
})
export function nice(value: number) {
  if (value <= 0 || !Number.isFinite(value)) return 1
  const m = 10 ** Math.floor(Math.log10(value))
  return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((v) => v * m >= value) ?? 10) * m
}
export function symmetric(values: number[], label = '幅度') {
  const m = nice(peak(values) * 1.03)
  return axis(-m, m, label)
}
export const curve = (
  name: string,
  x: number[],
  y: number[],
  color: Color = 'cyan',
  mark: Mark = 'line',
  fill = false,
): Curve => ({ name, x, y, color, mark, fill })
export const plane = (name: string, z: Complex[], color: Color = 'cyan', mark: Mark = 'cloud') =>
  curve(
    name,
    z.map((w) => w.re),
    z.map((w) => w.im),
    color,
    mark,
  )
export function plot(
  title: string,
  kind: PlotKind,
  x: Axis,
  y: Axis,
  curves: Curve[],
  options: Partial<Plot> = {},
): Plot {
  return { title, kind, x, y, curves, ...options }
}
export function frequency(
  f: number[],
  y: number[],
  title = '幅度谱',
  max = f[f.length - 1],
  mark: Mark = 'line',
  label = '幅度',
  min = 0,
) {
  const top = nice(peak(y) * 1.03)
  return plot(title, 'frequency', axis(min, max, 'f (Hz)'), axis(0, top, label), [
    curve('幅度', f, y, 'purple', mark, true),
  ])
}
export const clock = (max: number, unit = 's', min = 0, step = (max - min) / 1000) => ({
  min,
  max,
  unit,
  step,
})
export function polarPlot(title: string, curves: Curve[], range: number) {
  return plot(title, 'constellation', axis(-range, range, 'I'), axis(-range, range, 'Q'), curves, {
    fixedAspect: true,
  })
}
export function fmt(n: number, digits = 3) {
  return !Number.isFinite(n)
    ? '∞'
    : Math.abs(n) >= 1e4 || (Math.abs(n) > 0 && Math.abs(n) < 0.001)
      ? n.toExponential(2)
      : String(+n.toFixed(digits))
}
