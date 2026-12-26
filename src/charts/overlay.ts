import { seriesValue, harmonics, pulseConvolution } from '../dsp/fourier'
import { clamp, rad, TAU } from '../dsp/math'
import { type Experiment, type Curve, fmt } from '../lab/plots'
import { convolutionFrame } from '../lab/waves'
import { colorSets, type Theme } from '../styles/palette'
import { clip, dot, drawCurve, segment, type Ctx, type Colors } from './draw'
import { nearest, closest, type Frame, type Slot } from './geometry'

export type Point = { x: number; y: number }
export const valueAt = (exp: Experiment, t: number) =>
  exp.sim.clock.min + t * (exp.sim.clock.max - exp.sim.clock.min)

function phasors(ctx: Ctx, f: Frame, exp: Experiment, seconds: number, col: Colors) {
  const { width: w, height: h } = f,
    { freq, shape, terms, phase } = exp.params
  const hs = harmonics(shape, terms, 1)
  const angle = TAU * freq * seconds + rad(phase)
  const x0 = w * 0.265,
    y0 = h * 0.5
  const radiusBound = hs.reduce((total, h) => total + Math.abs(h.amplitude), 0)
  const scale = Math.min(h * 0.278, w * 0.135, (x0 - 5) / radiusBound)
  const start = w * 0.555,
    end = w - 8
  const tones = [col.cyan, col.purple, col.orange, col.green, col.pink, col.blue]
  ctx.save()
  segment(ctx, 6, y0, w - 7, y0, col.axis, 1, [3, 4])
  segment(ctx, x0, 6, x0, h - 6, col.axis, 1, [3, 4])
  segment(ctx, start, h * 0.12, start, h * 0.88, col.axis, 1, [3, 4])
  let x = x0,
    y = y0
  ctx.lineCap = 'round'
  hs.forEach(({ order, amplitude }, i) => {
    const color = tones[i % tones.length],
      r = Math.abs(amplitude) * scale
    const a = angle * order + (amplitude < 0 ? Math.PI : 0)
    const dx = r * Math.cos(a),
      dy = -r * Math.sin(a)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.strokeStyle = color + (i ? '92' : '77')
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = color + (i ? '0c' : '08')
    ctx.fill()
    segment(ctx, x, y, x + dx, y + dy, color, i ? 1.8 : 2.25)
    dot(ctx, x, y, i ? 2.5 : 3.1, color)
    if (r > 13) {
      const length = Math.min(7, r * 0.36),
        rot = -a
      ctx.beginPath()
      ctx.moveTo(x + dx, y + dy)
      for (const sign of [-1, 1]) {
        ctx.lineTo(
          x + dx - length * Math.cos(rot + sign * 0.48),
          y + dy - length * Math.sin(rot + sign * 0.48),
        )
      }
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
    }
    x += dx
    y += dy
  })
  segment(ctx, x, y, start, y, col.tick + 'c0', 1.2, [4, 3])
  dot(ctx, x, y, 3.1, col.white)
  const path = new Path2D()
  const steps = Math.ceil((end - start) * 2)
  for (let k = 0; k <= steps; k++) {
    const dx = k / steps
    path.lineTo(start + dx * (end - start), y0 - scale * seriesValue(hs, angle - dx * TAU * 0.95))
  }
  const grad = ctx.createLinearGradient(start, 0, end, 0)
  grad.addColorStop(0, col.cyan)
  grad.addColorStop(0.65, col.cyan + 'cc')
  grad.addColorStop(1, col.cyan + '36')
  ctx.strokeStyle = col.cyan + '16'
  ctx.lineWidth = 5
  ctx.stroke(path)
  ctx.strokeStyle = grad
  ctx.lineWidth = 2
  ctx.stroke(path)
  dot(ctx, start, y, 7, col.cyan + '36')
  dot(ctx, start, y, 3, col.cyan, col.white, 1.4)
  ctx.restore()
}

function marker(ctx: Ctx, f: Frame, c: Curve, t: number, col: Colors, exp: Experiment, read: boolean) {
  const i = nearest(c, t)
  const snap =
    c.mark === 'stem' || exp.sim.clock.unit === 'n' || ['fft', 'filter', 'awgn'].includes(exp.id)
  let value = c.y[i]
  if (!snap && c.x[i] !== t) {
    const j = i + (t > c.x[i] ? 1 : -1)
    if (j >= 0 && j < c.y.length && c.x[i] !== c.x[j])
      value += ((c.y[j] - value) * (t - c.x[i])) / (c.x[j] - c.x[i])
  }
  if (exp.id === 'convolution') {
    const { a, b, amp, xshape, hshape } = exp.params
    value = amp * pulseConvolution(t, a, b, xshape, hshape)
  }
  if (exp.id === 'series') {
    const { freq, terms, amp, phase, shape } = exp.params
    value = seriesValue(harmonics(shape, terms, amp), TAU * freq * t + rad(phase))
  }
  const x = f.px(snap ? c.x[i] : t),
    y = f.py(value)
  if (x < f.left || x > f.right || y < f.top || y > f.bottom || !isFinite(y)) return
  const color = col[c.color]
  segment(ctx, x, f.top, x, f.bottom, color + '96', 1.15, [4, 4])
  dot(ctx, x, y, 9, color + '33')
  dot(ctx, x, y, 4.5, color, col.white, 1.8)
  if (read) {
    ctx.save()
    const description =
      exp.id === 'z'
        ? 'h[' + c.x[i] + ']'
        : exp.id === 'convolution'
          ? 'y(t)'
          : c.name === '序列'
            ? 'x[' + c.x[i] + ']'
            : c.name
    const text = description + '  ' + fmt(Math.abs(value) < 1e-12 ? 0 : value, 4)
    ctx.font = '500 12px "IBM Plex Mono", "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const w = ctx.measureText(text).width + 20
    const left = clamp(x + (x + w + 16 <= f.right ? 12 : -12 - w), f.left + 1, f.right - w - 1)
    const top = clamp(y < f.top + 38 ? y + 10 : y - 36, f.top, f.bottom - 25)
    ctx.beginPath()
    ctx.roundRect(left, top, w, 25, 8)
    ctx.fillStyle = col.bg + 'f2'
    ctx.fill()
    ctx.strokeStyle = color + '78'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = color
    ctx.fillText(text, left + w / 2, top + 12.5)
    ctx.restore()
  }
}

function tooltip(
  ctx: Ctx,
  f: Frame,
  mouse: Point,
  col: Colors,
  curves: Curve[],
  kind: Experiment['sim'][Slot]['kind'],
) {
  const lines: { color: string; text: string }[] = []
  let x = mouse.x,
    y = mouse.y
  const first = curves.find((c) => !c.hideLabel) ?? curves[0]
  if (kind === 'complex') {
    const pick = curves.map((c) => ({ ...closest(c, f, x, y), c })).sort((a, b) => a.d - b.d)[0]
    if (pick.d < 24) {
      const { i, c } = pick
      x = f.px(c.x[i])
      y = f.py(c.y[i])
      lines.push({ color: col[c.color], text: c.name })
    }
    lines.push(
      { color: col.white, text: 'Re = ' + fmt(f.ux(x), 4) },
      { color: col.cyan, text: 'Im = ' + fmt(f.uy(y), 4) },
    )
  } else if (kind === 'constellation' && first) {
    const { i } = closest(first, f, x, y)
    x = f.px(first.x[i])
    y = f.py(first.y[i])
    lines.push(
      { color: col.cyan, text: 'I = ' + fmt(first.x[i]) },
      { color: col.purple, text: 'Q = ' + fmt(first.y[i]) },
    )
  } else {
    const vx = f.ux(x)
    lines.push({ color: col.white, text: 'x = ' + fmt(vx, 4) })
    for (const c of curves) {
      if (lines.length > 4 || c.hideLabel) continue
      const index = nearest(c, vx),
        u = f.px(c.x[index]),
        v = f.py(c.y[index])
      if (!Number.isFinite(v)) continue
      if (v >= f.top && v <= f.bottom && u >= f.left && u <= f.right)
        dot(ctx, u, v, 3.5, col[c.color], col.white, 1)
      lines.push({
        color: col[c.color],
        text:
          c.name +
          '  ' +
          fmt(c.y[index], 4) +
          (c.mark === 'stem' || c.mark === 'dots' ? ' @ ' + fmt(c.x[index]) : ''),
      })
    }
    if (lines.length === 1) lines.push({ color: col.cyan, text: 'y = ' + fmt(f.uy(y)) })
  }
  ctx.save()
  segment(ctx, x, f.top, x, f.bottom, col.tick + 'cd', 1, [4, 3])
  segment(ctx, f.left, y, f.right, y, col.tick + 'ad', 1, [4, 3])
  dot(ctx, x, y, 3, col.white)
  ctx.font = '500 12px "IBM Plex Mono", "PingFang SC",sans-serif'
  const tw = Math.max(...lines.map((l) => ctx.measureText(l.text).width)) + 22
  const th = lines.length * 20 + 14
  const tx = clamp(x + tw + 18 > f.width ? x - tw - 14 : x + 14, 2, f.width - tw - 2),
    ty = clamp(y - th * 0.5, 2, f.height - th - 2)
  ctx.fillStyle = col.bg + 'f5'
  ctx.strokeStyle = col.axis
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(tx, ty, tw, th, 10)
  ctx.fill()
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  lines.forEach((l, i) => {
    ctx.fillStyle = l.color
    ctx.fillText(l.text, tx + 11, ty + 17 + 20 * i)
  })
  ctx.restore()
}
export function paintOverlay(
  ctx: Ctx,
  exp: Experiment,
  slot: Slot,
  f: Frame,
  theme: Theme,
  progress: number,
  mouse?: Point,
  paused = false,
) {
  const plot = exp.sim[slot],
    col = colorSets[theme]
  const t =
    plot.kind === 'samples' && plot.probe ? Math.round(progress * plot.x.max) : valueAt(exp, progress)
  ctx.clearRect(0, 0, f.width, f.height)
  if (plot.kind === 'phasor') {
    phasors(ctx, f, exp, t, col)
    return
  }
  let curves = plot.curves
  if (plot.kind === 'convolution') {
    curves = convolutionFrame(exp.params, t)
    ctx.save()
    clip(ctx, f)
    for (const c of curves) drawCurve(ctx, c, f, col, plot.y.min, true)
    ctx.restore()
  }
  if (plot.probe && !mouse && plot.kind !== 'ber') {
    const probe = plot.curves.find((c) => !c.hideLabel)
    if (probe)
      marker(
        ctx,
        f,
        probe,
        t,
        col,
        exp,
        paused && (slot === 'main' || exp.id === 'convolution' || plot.kind === 'samples'),
      )
    else if (t >= f.min && t <= f.max)
      segment(ctx, f.px(t), f.top, f.px(t), f.bottom, col.cyan + 'aa', 1, [4, 4])
  }
  if (plot.symbols) {
    const index = clamp(Math.floor(t), 0, plot.symbols.length - 1)
    const { received, sent, decision } = plot.symbols[index]
    const x = f.px(received.re),
      y = f.py(received.im)
    if (x >= f.left && x < f.right && y >= f.top && y < f.bottom) {
      ctx.save()
      clip(ctx, f, 2)
      if (f.width > 480) {
        segment(ctx, f.px(0), f.py(0), x, y, col.purple + 'cc', 1.4)
        segment(ctx, f.px(sent.re), f.py(sent.im), x, y, col.white, 2, [3, 3])
      }
      dot(ctx, x, y, 8, col.purple + '59')
      dot(ctx, x, y, 4.7, col.purple, col.white, 1.6)
      ctx.restore()
    }
    if (f.left >= 82 && f.left < 164 && f.bottom - f.top >= 95) {
      // The compact constellation still identifies the symbol under the playhead.
      ctx.save()
      const y0 = (f.top + f.bottom) * 0.5
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const x0 = (f.left - 30) / 2
      for (const side of [0, 1]) {
        ctx.font = '11px Inter,sans-serif'
        ctx.fillStyle = col.tick
        ctx.fillText(side ? '判决' : '发送', side ? f.width - x0 : x0, y0 - 12)
        ctx.font = '500 13px "IBM Plex Mono",monospace'
        ctx.fillStyle = side ? (sent.label === decision ? col.cyan : col.pink) : col.orange
        ctx.fillText(
          side ? decision : sent.label,
          side ? f.width - x0 : x0,
          y0 + 10,
          Math.min(60, x0 * 2 - 3),
        )
      }
      ctx.restore()
    }
    if (f.left >= 164 && f.bottom - f.top >= 132) {
      ctx.save()
      const yy = (f.top + f.bottom) / 2,
        xx = (f.left - 27) / 2
      const m = sent.label === decision
      for (const side of [0, 1]) {
        const a = side ? received : sent
        const start = side ? f.width - xx : xx
        const colKey = side ? col.cyan : col.orange
        ctx.textAlign = 'center'
        ctx.font = '500 13px Inter,sans-serif'
        ctx.fillStyle = col.tick
        ctx.fillText(side ? '接收判决' : '发送符号  ' + (index + 1) + '/12', start, yy - 51)
        ctx.font = '500 24px "IBM Plex Mono",monospace'
        ctx.fillStyle = colKey
        ctx.fillText(side ? decision : sent.label, start, yy - 17)
        segment(ctx, start - 52, yy - 2, start + 52, yy - 2, col.axis)
        ctx.font = '500 13px "IBM Plex Mono",monospace'
        for (const [i, value] of [a.re, a.im].entries()) {
          ctx.fillStyle = col.tick
          ctx.textAlign = 'left'
          ctx.fillText(i === 0 ? 'I' : 'Q', start - 43, yy + 21 + i * 22)
          ctx.fillStyle = col.white
          ctx.textAlign = 'right'
          ctx.fillText(value.toFixed(3), start + 43, yy + 21 + i * 22)
        }
        if (side && f.height > 175) {
          ctx.fillStyle = m ? col.green : col.orange
          ctx.textAlign = 'center'
          ctx.font = '500 12px Inter,sans-serif'
          ctx.fillText(m ? '判决正确' : '判决错误', start, yy + 70)
        }
      }
      ctx.restore()
    }
  }
  if (mouse && mouse.x >= f.left && mouse.x <= f.right && mouse.y >= f.top && mouse.y <= f.bottom) {
    tooltip(ctx, f, mouse, col, curves, plot.kind)
  }
}
