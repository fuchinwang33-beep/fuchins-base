import { spectrum } from '../dsp/fourier'
import {
  am,
  compensatedOutput,
  fir,
  fmPhase,
  laplaceImpulse,
  laplaceMagnitude,
  response,
  zImpulse,
  zMagnitude,
} from '../dsp/systems'
import { db, peak, rad, range, span, TAU } from '../dsp/math'
import type { Params } from './catalog'
import { axis, clock, curve, fmt, frequency, nice, plot, symmetric, type Simulation } from './plots'

export function poles(p: Params, z: boolean): Simulation {
  const { radius: r, angle, zero: b, sigma: s, omega: w, time: t, length: n } = p
  const theta = rad(angle)
  const x = z ? range(n, (i) => i) : span(0, t, 1001)
  const h = z ? zImpulse(n, r, theta, b) : x.map((u) => laplaceImpulse(u, s, w, b))
  const curves = [curve('冲激响应', x, h, 'cyan', z ? 'stem' : 'line', true)]
  if (!z && p.env) {
    const env = x.map((u) => Math.hypot(1, (s - b) / w) * Math.exp(s * u))
    curves.push(curve('包络线', x, env, 'orange', 'dashed'), {
      ...curve(
        '负包络',
        x,
        env.map((v) => -v),
        'orange',
        'dashed',
      ),
      hideLabel: true,
    })
  }
  const main = plot(
    z ? '单位样值响应' : '单位冲激响应',
    'response',
    axis(0, z ? n - 1 : t, z ? 'n' : 't (s)'),
    symmetric(
      curves.flatMap((c) => c.y),
      z ? 'h[n]' : 'h(t)',
    ),
    curves,
    { probe: true },
  )
  const re = z ? r * Math.cos(theta) : s,
    im = z ? r * Math.sin(theta) : w
  const secondary = plot(
    z ? 'Z 平面零极点' : 'S 平面零极点',
    'complex',
    z ? axis(-1.5, 1.5, 'Re', 0.5) : axis(-5, 5, 'σ', 2),
    z ? axis(-1.5, 1.5, 'Im', 0.5) : axis(-9, 9, 'jω', 4),
    [
      curve('极点', [re, re], [im, -im], 'orange', 'cross'),
      curve('零点', z ? [b, 0] : [b], z ? [0, 0] : [0], 'cyan', 'ring'),
    ],
    { fixedAspect: z, caption: '拖动零点或极点' },
  )
  const f = span(0, z ? 1 : 12, 901)
  const magnitude = f.map((v) =>
    z ? zMagnitude(v * Math.PI, r, theta, b) : laplaceMagnitude(v, s, w, b),
  )
  const stable = z ? r < 1 : s < 0,
    boundary = z ? r === 1 : s === 0
  const detail = plot(
    stable ? '幅频响应' : z ? '单位圆上的代数值' : '虚轴上的代数值',
    'frequency',
    z ? axis(0, 1, 'ω/π') : axis(0, 12, 'ω (rad/s)'),
    axis(-50, 50, '幅度 (dB)'),
    [
      curve(
        '幅度',
        f,
        magnitude.map((v) => Math.min(50, db(v, -50))),
        'purple',
        'line',
        true,
      ),
    ],
  )
  return {
    main,
    secondary,
    detail,
    clock: clock(z ? n - 1 : t, z ? 'n' : 's', 0, z ? 1 : t / 1000),
    readings: [
      ['因果系统', stable ? '稳定' : boundary ? '临界 · 非 BIBO 稳定' : '不稳定'],
      ['收敛域', z ? '|z| > ' + r : 'Re(s) > ' + s],
      ['响应峰值', fmt(peak(h))],
    ],
    note:
      (z
        ? '拖动共轭极点改变半径与辐角。极点位于单位圆内时，因果系统稳定。'
        : '拖动共轭极点改变衰减速率和振荡频率。极点都在左半平面时，因果系统稳定。') +
      (stable
        ? '拖动实零点，比较频谱形状。'
        : '当前收敛域不包含' +
          (z ? '单位圆' : '虚轴') +
          '，下图仅取代数表达式的值，不能解释为稳态频率响应。') +
      ' 幅值显示限于 ±50 dB。',
  }
}

export function filterLab(p: Params): Simulation {
  const { order, cutoff, type, window, interfere } = p
  const fs = 1024,
    n = 100
  const h = fir(order, cutoff, fs, !!type, window)
  const input = (t: number) => Math.cos(TAU * 64 * t) + 0.6 * Math.cos(TAU * interfere * t)
  const t = range(n, (i) => i / fs)
  const y = compensatedOutput(h, fs, n, input)
  const curves = [curve('滤波输出', t, y, 'cyan', 'line', true)]
  if (p.input) curves.push(curve('输入信号', t, t.map(input), 'orange', 'dashed'))
  const main = plot('滤波前后对比', 'signal', axis(0, n / fs, 't (s)'), axis(-2, 2, '幅度'), curves, {
    probe: true,
  })
  const f = span(0, fs / 2, 801),
    gain = (v: number) => db(response(h, (TAU * v) / fs), -90)
  const secondary = plot(
    '幅频响应',
    'frequency',
    axis(0, 512, 'f (Hz)'),
    axis(-90, 10, '增益 (dB)'),
    [curve('响应', f, f.map(gain), 'purple', 'line', true)],
    { vLine: cutoff },
  )
  const detail = plot('单位样值响应', 'samples', axis(0, order, 'n'), symmetric(h, 'h[n]'), [
    curve(
      '滤波器系数',
      range(order + 1, (i) => i),
      h,
      'cyan',
      'stem',
    ),
  ])
  return {
    main,
    secondary,
    detail,
    clock: clock((n - 1) / fs, 's', 0, 1 / fs),
    readings: [
      ['群延迟', order / 2 + ' 点'],
      ['64 Hz 增益', fmt(gain(64), 2) + ' dB'],
      [interfere + ' Hz 增益', fmt(gain(interfere), 2) + ' dB'],
    ],
    note: '固定采样率 1024 Hz，输入包含 64 Hz 和可调的第二频率。在幅频响应图上拖动橙色截止线，观察它越过第二频率时的输出。主图展示已补偿 M/2 点群延迟的稳态波形。',
  }
}

export function analog(p: Params, fm: boolean): Simulation {
  const { fc, fm: fmHz, time, depth, deviation } = p
  const msg = (t: number) => Math.cos(TAU * fmHz * t)
  const carrier = (t: number) =>
    fm ? Math.cos(fmPhase(t, fc, fmHz, deviation)) : am(t, fc, fmHz, depth)
  const t = span(0, time, 2401)
  const curves = [curve('已调信号', t, t.map(carrier), 'cyan', 'line', true)]
  if (fm && p.message) curves.push(curve('调制信号', t, t.map(msg), 'orange', 'dashed'))
  if (!fm && p.env) {
    const env = t.map((v) => Math.abs(1 + depth * msg(v)))
    curves.push(curve('包络', t, env, 'orange', 'dashed'), {
      ...curve(
        '负包络',
        t,
        env.map((v) => -v),
        'orange',
        'dashed',
      ),
      hideLabel: true,
    })
  }
  const limit = fm ? 1.5 : nice(1.1 + depth)
  const main = plot(
    fm ? '调频波形' : '调幅波形',
    'signal',
    axis(0, time, 't (s)'),
    axis(-limit, limit, '幅度'),
    curves,
    { probe: true },
  )
  const { f, amplitudes } = spectrum(
    range(2048, (i) => carrier(i / 2048)),
    2048,
  )
  const positions = f.filter((v, i) => v <= Math.min(220, fc + 80) && amplitudes[i] > 1e-5)
  const values = positions.map((i) => amplitudes[i])
  const secondary = frequency(positions, values, '已调信号频谱', fc + 80, 'stem')
  if (p.db) {
    secondary.y = axis(-80, 5, 'dB')
    secondary.curves[0].y = values.map((v) => db(v, -80))
  }
  const lower = [
    curve(
      fm ? '瞬时频率' : '调制项',
      t,
      t.map((u) => (fm ? fc + deviation * msg(u) : depth * msg(u))),
      'purple',
    ),
  ]
  if (!fm && p.demod)
    lower.push(
      curve(
        '包络检波',
        t,
        t.map((u) => Math.abs(1 + depth * msg(u)) - 1),
        'orange',
        'dashed',
      ),
    )
  const detail = plot(
    fm ? '瞬时频率' : '包络检波与原信号',
    'response',
    axis(0, time, 't (s)'),
    fm ? axis(fc - 30, fc + 30, 'fᵢ (Hz)') : axis(-1.6, 1.6, '幅度'),
    lower,
    { probe: true },
  )
  return {
    main,
    secondary,
    detail,
    clock: clock(time),
    readings: fm
      ? [
          ['调频指数', fmt(deviation / fmHz)],
          ['频率范围', fc - deviation + '–' + (fc + deviation) + ' Hz'],
          ['卡森估计', 2 * (deviation + fmHz) + ' Hz'],
        ]
      : [
          ['下边带', fc - fmHz + ' Hz'],
          ['上边带', fc + fmHz + ' Hz'],
          ['边带功率占比', fmt((100 * depth ** 2) / (2 + depth ** 2), 1) + '%'],
        ],
    note:
      (fm
        ? '保持最大频偏不变，调高调制频率。边带间距增大，调频指数减小。卡森公式给出带宽的近似值。'
        : '把调幅指数增大到 1 以上，观察负峰处包络折返。下图从包络减去载波幅度 1，可直接看出过调制失真。') +
      ' 频谱取完整 1 秒样本，时域视窗可独立缩放。',
  }
}
