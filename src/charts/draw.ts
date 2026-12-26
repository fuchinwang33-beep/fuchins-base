import { TAU, clamp } from '../dsp/math'
import { type Curve, type Plot, type Experiment, fmt } from '../lab/plots'
import { colorSets, type Theme } from '../styles/palette'
import { ticks, tickLabel, type Frame, type Slot } from './geometry'
import { MODES, spacing } from '../dsp/digital'

export type Ctx = CanvasRenderingContext2D
export type Colors = typeof colorSets.dark

export function segment(
  ctx: Ctx,
  x: number,
  y: number,
  xx: number,
  yy: number,
  style: string,
  width = 1,
  dash: number[] = [],
) {
  ctx.strokeStyle = style
  ctx.lineWidth = width
  ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(xx, yy)
  ctx.stroke()
  ctx.setLineDash([])
}
export function dot(ctx: Ctx, x: number, y: number, r: number, fill: string, edge?: string, width = 1) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fillStyle = fill
  ctx.fill()
  if (edge) {
    ctx.lineWidth = width
    ctx.strokeStyle = edge
    ctx.stroke()
  }
}
function label(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  color: string,
  align: CanvasTextAlign = 'center',
) {
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y)
}
export function clip(ctx: Ctx, f: Frame, pad = 0) {
  ctx.beginPath()
  ctx.rect(f.left - pad, f.top - pad, f.right - f.left + 2 * pad, f.bottom - f.top + 2 * pad)
  ctx.clip()
}

function drawAxes(ctx: Ctx, plot: Plot, f: Frame, grid: boolean, col: Colors) {
  const { px, py, top, bottom, left, right, compact } = f
  const span = right - left,
    high = bottom - top
  const xx = ticks(plot.x, f.min, f.max, span / (compact ? 48 : 55))
  const yy = ticks(plot.y, f.ymin, f.ymax, high / (compact ? 26 : 30))
  ctx.save()
  ctx.font = '12px "IBM Plex Mono",monospace'
  if (plot.band) {
    const { from, to, label: text } = plot.band
    const x1 = clamp(px(from), left, right),
      x2 = clamp(px(to), left, right)
    ctx.fillStyle = col.cyan + '12'
    ctx.fillRect(x1, top, x2 - x1, high)
    if (x2 - x1 > 30) label(ctx, text, (x1 + x2) / 2, top + 9, col.cyan)
  }
  const xText = plot.x.label
  const unitsW = ctx.measureText(xText).width
  let last = -100
  const outerRight = plot.fixedAspect ? Math.min(f.width - 3, right + unitsW + 24) : f.width - 3
  for (const v of xx) {
    const x = px(v)
    const tx = Math.round(x) + 0.5
    if (grid || v === 0)
      segment(ctx, tx, top, tx, bottom, v === 0 ? col.axis : col.grid, 1, v === 0 ? [] : [3, 4])
    const str = tickLabel(v)
    const w = ctx.measureText(str).width
    if (x - w / 2 > last + 7 && x + w / 2 < outerRight - unitsW - 4) {
      label(ctx, str, x, bottom + 18, col.tick)
      last = x + w / 2
    }
  }
  label(ctx, xText, outerRight, bottom + 18, col.tick, 'right')
  for (const v of yy) {
    const y = py(v)
    const ty = Math.round(y) + 0.5
    if (grid || v === 0)
      segment(ctx, left, ty, right, ty, v === 0 ? col.axis : col.grid, 1, v === 0 ? [] : [3, 4])
    label(ctx, tickLabel(v, plot.y.log), left - 10, y, col.tick, 'right')
  }
  if (plot.y.min !== 0) segment(ctx, left, bottom + 0.5, right, bottom + 0.5, col.grid)
  if (plot.x.min !== 0) segment(ctx, left + 0.5, top, left + 0.5, bottom, col.grid)
  ctx.font = '12px Inter, "PingFang SC", sans-serif'
  label(
    ctx,
    plot.y.label,
    Math.max(4, left - (plot.fixedAspect ? 42 : 37)),
    plot.fixedAspect ? Math.max(7, top - 3) : 7,
    col.tick,
    'left',
  )
  if (plot.hLine !== undefined)
    segment(ctx, left, py(plot.hLine), right, py(plot.hLine), col.orange, 1.4, [5, 6])
  if (plot.vLine !== undefined && plot.vLine >= f.min && plot.vLine <= f.max)
    segment(ctx, px(plot.vLine), top, px(plot.vLine), bottom, col.orange, 1.3, [4, 4])
  ctx.restore()
}

export function drawCurve(ctx: Ctx, c: Curve, f: Frame, col: Colors, yMin: number, highlight = false) {
  const { px, py, left, right, bottom, top } = f
  const { x, y, mark } = c
  const color = col[c.color]
  const base = clamp(py(yMin < 0 ? yMin : 0), top, bottom)
  const zero = clamp(py(0), top, bottom)
  const origin = yMin < 0 && c.fill && Math.max(...y) <= 10 && yMin <= -30 ? base : zero
  const grad = ctx.createLinearGradient(0, top, 0, bottom)
  grad.addColorStop(0, color + '47')
  grad.addColorStop(0.5, color + '09')
  grad.addColorStop(1, color + '33')
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (c.faint) ctx.globalAlpha = 0.72
  if (['dots', 'stem', 'cloud', 'bar', 'ring', 'cross'].includes(mark)) {
    const w = x.length > 1 ? Math.max(0.7, Math.abs(px(x[1]) - px(x[0])) * 0.77) : 8
    const radius =
      mark === 'cloud'
        ? x.length > 500
          ? 1.65
          : 2.7
        : mark === 'stem'
          ? x.length < 20
            ? 3.9
            : x.length < 60
              ? 2.8
              : 1.7
          : x.length > 200
            ? 1.55
            : 3.9
    if (mark === 'cloud') ctx.globalAlpha = x.length > 500 ? 0.48 : 0.75
    const bars = ctx.createLinearGradient(0, top, 0, bottom)
    bars.addColorStop(0, color)
    bars.addColorStop(1, color + '60')
    const stemY = yMin <= -30 ? bottom : zero
    for (let i = 0; i < x.length; i++) {
      const u = px(x[i]),
        v = py(y[i])
      if (!Number.isFinite(v) || u < left - 0.5 || u > right + 0.5) continue
      if (mark === 'bar') {
        ctx.fillStyle = bars
        ctx.fillRect(u - w / 2, v, w, bottom - v)
      } else if (mark === 'cross') {
        const d = 5.5
        dot(ctx, u, v, 10, color + '19')
        segment(ctx, u - d, v - d, u + d, v + d, color, 2.4)
        segment(ctx, u - d, v + d, u + d, v - d, color, 2.4)
      } else if (mark === 'ring') {
        dot(
          ctx,
          u,
          v,
          highlight ? 6 : 4.7,
          highlight ? col.bg : 'transparent',
          color,
          highlight ? 2.4 : 1.8,
        )
      } else {
        if (mark === 'stem') {
          ctx.strokeStyle = bars
          ctx.lineWidth = x.length < 14 ? 3.2 : x.length <= 34 ? 2 : 1.25
          ctx.beginPath()
          ctx.moveTo(u, stemY)
          ctx.lineTo(u, v)
          ctx.stroke()
          if (x.length <= 12 && Math.abs(v - stemY) > 3) {
            const glow = ctx.createLinearGradient(u - 10, 0, u + 10, 0)
            glow.addColorStop(0, color + '00')
            glow.addColorStop(0.5, color + '27')
            glow.addColorStop(1, color + '00')
            ctx.fillStyle = glow
            ctx.fillRect(u - 10, v, 20, stemY - v)
          }
        }
        if ((mark === 'stem' && x.length < 20) || (mark === 'dots' && x.length < 24))
          dot(ctx, u, v, radius + 3, color + '1a')
        dot(ctx, u, v, radius, color)
      }
    }
    ctx.restore()
    return
  }
  const path = new Path2D()
  let connected = false
  for (let i = 0; i < x.length; i++) {
    const u = px(x[i]),
      v = py(y[i])
    if (!Number.isFinite(v)) {
      connected = false
      continue
    }
    if (!connected) path.moveTo(u, v)
    else {
      if (mark === 'step') path.lineTo(u, py(y[i - 1]))
      path.lineTo(u, v)
    }
    connected = true
  }
  if (c.fill && x.length) {
    const area = new Path2D(path)
    area.lineTo(px(x[x.length - 1]), origin)
    area.lineTo(px(x[0]), origin)
    area.closePath()
    ctx.fillStyle = grad
    ctx.fill(area)
  }
  if (mark === 'trace') ctx.globalAlpha = 0.27
  if (mark === 'component') ctx.globalAlpha = 0.48
  if (mark === 'dashed') ctx.setLineDash([6, 5])
  const lw =
    mark === 'trace'
      ? 1.08
      : mark === 'component'
        ? 1
        : mark === 'dashed'
          ? 1.65
          : highlight
            ? 2.4
            : 1.75
  if (mark === 'line' && x.length <= 5000) {
    ctx.strokeStyle = color + '12'
    ctx.lineWidth = lw + 5
    ctx.stroke(path)
    ctx.strokeStyle = color + '18'
    ctx.lineWidth = lw + 2
    ctx.stroke(path)
  }
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.stroke(path)
  if (mark === 'lineDots') x.forEach((v, i) => dot(ctx, px(v), py(y[i]), 3, color))
  ctx.restore()
}

function planeExtras(ctx: Ctx, exp: Experiment, plot: Plot, f: Frame, col: Colors) {
  const { px, py, top, left, right, bottom } = f,
    { id, params: p } = exp
  ctx.save()
  clip(ctx, f)
  if (plot.kind === 'complex') {
    const circle = (radius: number) => {
      ctx.ellipse(px(0), py(0), px(radius) - px(0), py(0) - py(radius), 0, 0, TAU)
    }
    if (p.roc) {
      ctx.fillStyle = col.cyan + '12'
      if (id === 'z') {
        ctx.beginPath()
        ctx.rect(left, top, right - left, bottom - top)
        circle(p.radius)
        ctx.fill('evenodd')
      } else ctx.fillRect(px(p.sigma), top, right - px(p.sigma), bottom - top)
    }
    if (id === 'z' && p.circle) {
      ctx.beginPath()
      circle(1)
      ctx.setLineDash([4, 4])
      ctx.strokeStyle = col.tick
      ctx.lineWidth = 1
      ctx.stroke()
    }
    if (p.roc) {
      if (id === 'z') {
        ctx.beginPath()
        circle(p.radius)
        ctx.setLineDash([2, 4])
        ctx.strokeStyle = col.cyan
        ctx.stroke()
      } else segment(ctx, px(p.sigma), top, px(p.sigma), bottom, col.cyan, 1, [3, 4])
    }
  }
  if (plot.kind === 'constellation' && p.boundaries) {
    const m = MODES[p.mode],
      l = m === 2 ? 2 : Math.sqrt(m)
    for (let i = 1; i < l; i++) {
      const distance = (2 * i - l) * spacing(m)
      segment(ctx, px(distance), top, px(distance), bottom, col.orange + '98', 1, [4, 4])
      if (m !== 2) segment(ctx, left, py(distance), right, py(distance), col.orange + '98', 1, [4, 4])
    }
  }
  ctx.restore()
}

export function paintBase(ctx: Ctx, exp: Experiment, slot: Slot, f: Frame, theme: Theme) {
  const col = colorSets[theme],
    plot = exp.sim[slot]
  ctx.clearRect(0, 0, f.width, f.height)
  if (plot.kind === 'phasor') return
  drawAxes(ctx, plot, f, !!exp.params.grid, col)
  planeExtras(ctx, exp, plot, f, col)
  if (plot.kind === 'convolution') return
  ctx.save()
  clip(ctx, f, plot.kind === 'complex' ? 9 : plot.kind === 'constellation' ? 0 : 4)
  for (const c of plot.curves)
    drawCurve(ctx, c, f, col, plot.y.min, slot === 'main' || plot.kind === 'complex')
  ctx.restore()
  if (plot.opening && plot.opening.x >= f.min && plot.opening.x <= f.max) {
    const { lo, hi, x } = plot.opening
    const u = f.px(x),
      v = f.py(lo),
      top = f.py(hi)
    const lineColor = hi > lo ? col.green : col.pink
    ctx.save()
    if (hi > lo) {
      segment(ctx, u, v, u, top, col.bg + 'aa', 5)
      segment(ctx, u, v, u, top, lineColor, 2.5)
      for (const y of [v, top]) segment(ctx, u - 7, y, u + 7, y, lineColor, 2)
    } else dot(ctx, u, (v + top) / 2, 4, lineColor, col.white)
    const height = fmt(Math.max(0, hi - lo))
    ctx.font = '500 12px "IBM Plex Mono",sans-serif'
    const tw = ctx.measureText(height).width + 15
    const tx = u + tw + 15 < f.right ? u + 10 : u - tw - 10,
      ty = (top + v) / 2
    ctx.fillStyle = col.bg + 'ec'
    ctx.beginPath()
    ctx.roundRect(tx, ty - 10, tw, 20, 6)
    ctx.fill()
    label(ctx, height, tx + tw / 2, ty, lineColor)
    ctx.restore()
  }
  if (exp.id === 'series' && slot === 'secondary') {
    const c = plot.curves[0]
    if (c.x.length <= Math.floor((f.right - f.left) / 45)) {
      ctx.save()
      ctx.font = '12px "IBM Plex Mono", monospace'
      c.x.forEach((v, i) => {
        const x = f.px(v)
        if (x > f.left + 5 && x < f.right - 5)
          label(ctx, fmt(c.y[i], 2), x, Math.max(10, f.py(c.y[i]) - 15), col.purple)
      })
      ctx.restore()
    }
  }
}
