import { clamp, range } from '../dsp/math'
import type { Axis, Curve, Plot } from '../lab/plots'

export type Slot = 'main' | 'secondary' | 'detail'
export type Frame = ReturnType<typeof frameFor>

export function frameFor(plot: Plot, width: number, height: number, zoom = 1, center = 0.5) {
  const compact = width < 420
  const x = plot.x,
    y = plot.y
  const extent = (x.max - x.min) / zoom
  const min = clamp(x.min + center * (x.max - x.min) - extent / 2, x.min, x.max - extent)
  const max = min + extent
  let top = plot.fixedAspect ? 9 : 25,
    bottom = height - (plot.fixedAspect ? 23 : 32)
  // A dragged spectral line may change the Y scale from 1.2 to 1 in a
  // single frame. A fixed gutter keeps the frequency under the pointer.
  let left =
    plot.kind === 'frequency'
      ? 48
      : Number.isInteger(y.min) && Number.isInteger(y.max) && !y.log
        ? 41
        : 48
  if (Math.max(Math.abs(y.min), Math.abs(y.max)) >= 1000) left = 59
  let right = width - (x.ticks ? 38 : x.label.length > 4 ? (compact ? 46 : 55) : 32)
  const originalLeft = left
  const ymin = y.log ? Math.log10(y.min) : y.min
  const ymax = y.log ? Math.log10(y.max) : y.max
  if (plot.fixedAspect) {
    const side = Math.min(right - left, bottom - top)
    top = (height - side - 12) / 2
    bottom = top + side
    left = (width - side) / 2
    right = left + side
  }
  const scaleX = (right - left) / (max - min)
  const scaleY = (bottom - top) / (ymax - ymin)
  const px = (v: number) => left + (v - min) * scaleX
  const py = (v: number) => bottom - ((y.log ? Math.log10(v) : v) - ymin) * scaleY
  const ux = (v: number) => min + (v - left) / scaleX
  const uy = (v: number) => (y.log ? 10 ** (ymin + (bottom - v) / scaleY) : ymin + (bottom - v) / scaleY)
  return {
    width,
    height,
    top,
    bottom,
    left,
    right,
    min,
    max,
    ymin,
    ymax,
    px,
    py,
    ux,
    uy,
    compact,
    originalLeft,
  }
}

function autoStep(h: number) {
  if (h <= 0 || !Number.isFinite(h)) return 1
  const mag = 10 ** Math.floor(Math.log10(h))
  return ([1, 2, 2.5, 5, 10].find((n) => n * mag >= h - 0.0000001) ?? 10) * mag
}
export function ticks(a: Axis, min: number, max: number, limit: number) {
  if (a.ticks) return a.ticks.filter((v) => v >= min && v <= max)
  if (a.log) return range(Math.floor(max - min) + 1, (i) => 10 ** (min + i))
  const target = Math.max(2, Math.min(10, Math.floor(limit)))
  let step = a.step ?? autoStep((max - min) / target)
  if (a.step && (max - min) / a.step > (target + 1) * 1.36)
    step *= Math.ceil((max - min) / a.step / target)
  const start = Math.ceil(min / step - 1e-6)
  const count = Math.max(0, Math.floor(max / step + 1e-6) - start + 1)
  return range(count, (i) => +((start + i) * step).toPrecision(10))
}

export function tickLabel(v: number, log = false) {
  if (log)
    return (
      '10' +
      String(Math.round(Math.log10(v)))
        .split('')
        .map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]))
        .join('')
    )
  if (Math.abs(v) >= 1e4 || (Math.abs(v) > 0 && Math.abs(v) < 0.001))
    return v
      .toExponential(2)
      .replace(/\.?0+e/, 'e')
      .replace('+', '')
  return String(+v.toFixed(3))
}

export function nearest(c: Curve, x: number) {
  let l = 0,
    r = c.x.length - 1
  if (r <= 0) return 0
  while (l + 1 < r) {
    const m = (l + r) >> 1
    if (c.x[m] < x) l = m
    else r = m
  }
  return Math.abs(c.x[l] - x) <= Math.abs(c.x[r] - x) ? l : r
}
export function closest(c: Curve, f: Frame, x: number, y: number) {
  let i = 0,
    d = Infinity
  c.x.forEach((v, k) => {
    const dx = f.px(v) - x,
      dy = f.py(c.y[k]) - y
    if (dx * dx + dy * dy < d) {
      d = dx * dx + dy * dy
      i = k
    }
  })
  return { i, d: Math.sqrt(d) }
}
