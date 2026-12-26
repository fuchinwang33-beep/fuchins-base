import type { Experiment } from './plots'
import { convolutionFrame } from './waves'
import { type Theme, colorSets } from '../styles/palette'
import { labs } from './catalog'
import { paramSummary } from './location'
import { frameFor, type Slot } from '../charts/geometry'
import { paintBase } from '../charts/draw'
import { paintOverlay, valueAt } from '../charts/overlay'

const slots: Slot[] = ['main', 'secondary', 'detail']
export function csv(exp: Experiment, progress: number) {
  const rows = [['实验', '图表', '曲线', '横轴', '纵轴', 'x', 'y', '时间轴位置', '单位', '随机种子']]
  const t = valueAt(exp, progress)
  for (const slot of slots) {
    const fig = exp.sim[slot]
    const curves = fig.kind === 'convolution' ? convolutionFrame(exp.params, t) : fig.curves
    for (const c of curves) {
      c.x.forEach((x, i) =>
        rows.push([
          labs[exp.id].title,
          fig.title,
          c.name,
          fig.kind === 'phasor' ? '谐波阶次' : fig.x.label,
          fig.kind === 'phasor' ? '有符号系数' : fig.y.label,
          String(x),
          Number.isFinite(c.y[i]) ? String(c.y[i]) : '',
          String(t),
          exp.sim.clock.unit,
          labs[exp.id].random ? String(exp.params.seed) : '',
        ]),
      )
    }
  }
  return (
    '\uFEFF' +
    rows.map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(',')).join('\r\n')
  )
}
export function saveBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 5000)
}
export async function chartImage(exp: Experiment, progress: number, theme: Theme) {
  const el = document.createElement('canvas')
  el.width = 2400
  el.height = 1872
  const ctx = el.getContext('2d')!
  const col = colorSets[theme]
  ctx.scale(2, 2)
  ctx.fillStyle = col.bg
  ctx.fillRect(0, 0, 1200, 936)
  ctx.fillStyle = col.white
  ctx.font = '600 28px Inter, sans-serif'
  ctx.fillText(labs[exp.id].title + '   /   SignalLab', 36, 54)
  ctx.fillStyle = col.tick
  ctx.font = '16px Inter,sans-serif'
  ctx.fillText(
    paramSummary(exp.id, exp.params).join('    ') +
      (labs[exp.id].random ? '    种子 ' + exp.params.seed : ''),
    36,
    90,
    1100,
  )
  function add(slot: Slot, x: number, y: number, w: number, h: number) {
    const fig = exp.sim[slot]
    ctx.fillStyle = col.white
    ctx.font = '600 18px Inter,sans-serif'
    ctx.fillText(fig.title, x, y)
    let left = x + ctx.measureText(fig.title).width + 34
    ctx.font = '14px Inter,sans-serif'
    fig.curves
      .filter((c) => !c.hideLabel)
      .forEach((c) => {
        ctx.fillStyle = col[c.color]
        ctx.fillText(c.name, left, y)
        left += ctx.measureText(c.name).width + 25
      })
    const frame = frameFor(fig, w, h)
    for (const layer of ['base', 'overlay']) {
      const canvas = document.createElement('canvas')
      canvas.width = w * 2
      canvas.height = h * 2
      const target = canvas.getContext('2d')!
      target.scale(2, 2)
      if (layer === 'base') paintBase(target, exp, slot, frame, theme)
      else paintOverlay(target, exp, slot, frame, theme, progress)
      ctx.drawImage(canvas, x, y + 18, w, h)
    }
  }
  add('main', 36, 144, 1128, 304)
  add('secondary', 36, 521, 544, 305)
  add('detail', 620, 521, 544, 305)
  ctx.fillStyle = col.tick
  ctx.font = '16px Inter,sans-serif'
  ctx.fillText(
    exp.sim.readings.map(([k, v]) => k + '  ' + v).join('     ') +
      '     |     ' +
      Number(valueAt(exp, progress).toFixed(4)) +
      ' ' +
      exp.sim.clock.unit,
    36,
    897,
    1110,
  )
  return new Promise<Blob>((resolve, reject) =>
    el.toBlob((b) => (b ? resolve(b) : reject(new Error('无法生成图片'))), 'image/png'),
  )
}
