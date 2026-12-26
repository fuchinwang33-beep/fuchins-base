import {
  compactPulse,
  harmonics,
  pulse,
  pulseConvolution,
  pulseMagnitude,
  pulseTransform,
  seriesValue,
  spectrum,
  targetWave,
  windowValues,
} from '../dsp/fourier'
import { db, peak, rad, range, span, TAU } from '../dsp/math'
import { aliasFrequency, reconstructedSine } from '../dsp/systems'
import type { Params } from './catalog'
import { axis, clock, curve, fmt, frequency, nice, plot, type Curve, type Simulation } from './plots'

export function series(p: Params): Simulation {
  const { shape, terms: n, amp: a, freq: f, phase } = p
  const angle = rad(phase)
  const harmon = harmonics(shape, n, a)
  const x = span(0, 2, Math.max(2001, 1 + Math.ceil(n * f * 64)))
  const signal = x.map((t) => seriesValue(harmon, TAU * f * t + angle))
  const curves: Curve[] = []
  if (p.components)
    harmon.forEach(({ order, amplitude }, i) => {
      curves.push({
        ...curve(
          order + ' 次分量',
          x,
          x.map((t) => amplitude * Math.sin(order * (TAU * f * t + angle))),
          i % 2 ? 'purple' : 'blue',
          'component',
        ),
        hideLabel: true,
      })
    })
  curves.push(curve('合成信号', x, signal, 'cyan', 'line', true))
  if (p.target)
    curves.push(
      curve(
        '目标波形',
        x,
        x.map((t) => a * targetWave(shape, TAU * f * t + angle)),
        'orange',
        'dashed',
      ),
    )
  const limit = 1.5 * a
  const main = plot(
    '时域波形',
    'signal',
    axis(0, 2, 't (s)', 0.25),
    axis(-limit, limit, '幅度', a / 2),
    curves,
    { probe: true },
  )
  const bins = harmon.map((h) => h.order * f),
    values = harmon.map((h) => Math.abs(h.amplitude))
  const high = harmon[n - 1].order
  const secondary = frequency(bins, values, '幅度频谱', Math.max(10, high + 1) * f, 'stem')
  if (n <= 8 && n >= 3) secondary.x.ticks = bins
  secondary.x.step = (high > 20 ? 5 : high > 12 ? 3 : high > 10 ? 2 : 1) * f
  secondary.curves[0].name = '谐波幅度'
  const detail = plot('旋转相量', 'phasor', axis(-2 * a, 2 * a, '实部'), axis(-2 * a, 2 * a, '虚部'), [
    curve(
      '谐波系数',
      harmon.map((h) => h.order),
      harmon.map((h) => h.amplitude),
    ),
  ])
  const rmsError = Math.sqrt(
    signal.reduce((s, v, i) => s + (v - a * targetWave(shape, TAU * f * x[i] + angle)) ** 2, 0) /
      x.length,
  )
  return {
    main,
    secondary,
    detail,
    clock: clock(2),
    readings: [
      ['基波周期', fmt(1 / f) + ' s'],
      ['最高谐波', fmt(high * f) + ' Hz'],
      ['窗口均方根误差', fmt(rmsError)],
    ],
    note:
      shape === 0
        ? '将谐波项数从 1 调到 25，观察跳变附近的振铃。过冲区逐渐变窄，峰值仍比平台高约跳变量的 9%，这就是吉布斯现象。'
        : shape === 1
          ? '三角波只含奇次谐波。把频率提高到基波的 3 倍，对应分量的幅度只有基波的 1/9，波峰会随项数增加而变尖。'
          : '锯齿波同时包含奇、偶次谐波。相邻系数交替变号，幅度按阶次的倒数衰减。观察下跳沿附近的过冲。',
  }
}

function support({ xshape, hshape, a, b }: Params) {
  const left = xshape ? a : a / 2,
    right = hshape ? b : b / 2
  return { left, right, width: left + right, extent: nice((left + 2 * right) * 1.05) }
}
export function convolutionFrame(p: Params, t: number): Curve[] {
  const { xshape, hshape, a, b, amp } = p
  const { left, right, extent } = support(p)
  // Keep the moving pulse on screen and resolve both sides of every jump
  // even if the current overlap is narrower than one display pixel.
  const edges = [-extent, -left, 0, left, t - right, t, t + right, extent].sort((u, v) => u - v)
  const x: number[] = []
  for (let i = 1; i < edges.length; i++) {
    const lo = edges[i - 1],
      hi = edges[i]
    if (hi - lo < 1e-12) continue
    const offset = Math.min(1e-10, (hi - lo) / 4)
    x.push(...span(lo + offset, hi - offset, 33))
  }
  const input = x.map((u) => amp * compactPulse(xshape, u, a))
  const response = x.map((u) => compactPulse(hshape, t - u, b))
  const curves = [curve('输入 x(τ)', x, input), curve('滑动 h(t−τ)', x, response, 'orange', 'dashed')]
  if (p.product)
    curves.push(
      curve(
        '乘积',
        x,
        input.map((v, i) => v * response[i]),
        'purple',
        'line',
        true,
      ),
    )
  return curves
}
export function convolution(p: Params): Simulation {
  const { xshape, hshape, a, b, amp } = p
  const { width, extent } = support(p)
  const t = span(-width, width, 601),
    f = span(0, 4, 401)
  const y = t.map((v) => amp * pulseConvolution(v, a, b, xshape, hshape))
  const main = plot(
    '翻转与平移',
    'convolution',
    axis(-extent, extent, 'τ (s)'),
    axis(-0.2, nice(Math.max(1, amp) * 1.3), '幅度'),
    convolutionFrame(p, 0),
  )
  const secondary = plot(
    '卷积结果',
    'response',
    axis(-width, width, 't (s)'),
    axis(0, nice(peak(y) * 1.2), 'y(t)'),
    [curve('卷积', t, y, 'purple', 'line', true)],
    { probe: true },
  )
  const detail = frequency(
    f,
    f.map((v) => amp * pulseMagnitude(xshape, v, a) * pulseMagnitude(hshape, v, b)),
    '输出幅度谱',
  )
  detail.curves[0].color = 'cyan'
  return {
    main,
    secondary,
    detail,
    clock: clock(width, 's', -width),
    readings: [
      ['非零区间长度', fmt(2 * width) + ' s'],
      ['卷积峰值', fmt(peak(y))],
      ['曲线面积', fmt(a * b * amp)],
    ],
    note: '选择斜坡作为冲激响应，观察上升斜坡翻转成下降斜坡。拖动时间轴，紫色乘积曲线的面积就是下方的卷积值。矩形的宽度为全宽，三角形与斜坡的宽度为半底宽。',
  }
}

export function ctft(p: Params): Simulation {
  const { shape, width, amp, delay, span: band } = p
  const t = span(-5, 5, 2001),
    f = span(-band, band, 1201)
  const original = (v: number) => amp * pulse(shape, v, width)
  const curves = [
    curve(
      '平移后',
      t,
      t.map((v) => original(v - delay)),
      'cyan',
      'line',
      true,
    ),
  ]
  if (p.origin) curves.push(curve('原信号', t, t.map(original), 'orange', 'dashed'))
  const main = plot(
    '时域脉冲',
    'signal',
    axis(-5, 5, 't (s)'),
    axis(-amp * 0.15, 1.4 * amp, '幅度'),
    curves,
    { probe: true },
  )
  const signed = f.map((v) => amp * pulseTransform(shape, v, width))
  const secondary = frequency(f, signed.map(Math.abs), '幅度谱', band, 'line', '|X(f)|', -band)
  const phase = f.map((v, i) => {
    const a = -TAU * v * delay
    return Math.abs(signed[i]) < 1e-6 * width * amp
      ? NaN
      : (Math.atan2(signed[i] * Math.sin(a), signed[i] * Math.cos(a)) * 180) / Math.PI
  })
  const detail = plot(
    '相位谱',
    'frequency',
    axis(-band, band, 'f (Hz)'),
    axis(-180, 180, '相位 (°)', 90),
    [curve('相位', f, phase, 'cyan', 'dots')],
  )
  return {
    main,
    secondary,
    detail,
    clock: clock(5, 's', -5),
    readings: [
      ['直流值', fmt(amp * width)],
      ['首个正零点', shape === 2 ? '无' : fmt(1 / width) + ' Hz'],
      ['相位斜率', fmt(-TAU * delay) + ' rad/Hz'],
    ],
    note: '拖动时间偏移，幅度谱不变，相位增加线性项 −2πft₀。相位折回到 ±180°，幅度接近零时隐藏相位。矩形宽度为全宽，三角形为半底宽，高斯为尺度参数。',
  }
}

export function fftLab(p: Params): Simulation {
  const { size, window: w, ratio, f1, f2 } = p
  const n = 64 * 2 ** size,
    fs = 1024
  const time = range(n, (i) => i / fs)
  const x = time.map((t) => Math.cos(TAU * f1 * t) + ratio * Math.cos(TAU * f2 * t))
  const weights = windowValues(n, w)
  const curves = [curve('原信号', time, x, 'cyan', 'line')]
  if (p.windowed)
    curves.push(
      curve(
        '加窗后',
        time,
        x.map((v, i) => v * weights[i]),
        'orange',
        'dashed',
      ),
    )
  const main = plot('采样序列', 'signal', axis(0, n / fs, 't (s)'), axis(-2.2, 2.2, '幅度'), curves, {
    probe: true,
  })
  const { amplitudes, f, phases } = spectrum(x, fs, w)
  const secondary = frequency(f, amplitudes, 'FFT 幅度谱', 512, n <= 128 ? 'stem' : 'line')
  if (p.db) {
    secondary.curves[0].y = amplitudes.map((a) => db(a, -80))
    secondary.y = axis(-80, 10, 'dB')
  }
  const threshold = peak(amplitudes) * 0.001
  const detail = plot('频点相位', 'frequency', axis(0, 512, 'f (Hz)'), axis(-180, 180, '相位 (°)', 90), [
    curve(
      '相位',
      f,
      phases.map((v, i) => (amplitudes[i] < threshold ? NaN : v)),
      'cyan',
      'dots',
    ),
  ])
  return {
    main,
    secondary,
    detail,
    clock: clock((n - 1) / fs, 's', 0, 1 / fs),
    readings: [
      ['采样率', fs + ' Hz'],
      ['频点间隔', fmt(fs / n) + ' Hz'],
      ['最大谱线', f[amplitudes.indexOf(peak(amplitudes))] + ' Hz'],
    ],
    note: '可直接在幅度谱上拖动最近的频率分量。先选矩形窗，再把第二频率调到两个频点之间，观察谱泄漏。换 Hann 窗可压低旁瓣，但主瓣会变宽。幅度已校正窗增益，相位仅显示高于峰值 −60 dB 的频点。',
  }
}

export function sampled(p: Params, alias: boolean): Simulation {
  const { freq: f, fs, phase, amp } = p
  const shape = alias ? 3 : p.shape,
    phi = rad(phase)
  const wave = (t: number) => amp * targetWave(shape, TAU * f * t + phi)
  const t = span(0, 1, 2001),
    st = range(fs + 1, (i) => i / fs),
    samples = st.map(wave)
  const base = aliasFrequency(f, fs)
  const curves: Curve[] = []
  if (alias || p.analog) curves.push(curve('连续信号', t, t.map(wave), 'cyan', 'line', true))
  if (alias && p.reconstruct)
    curves.push(
      curve(
        '重建信号',
        t,
        t.map((u) => amp * reconstructedSine(u, f, fs, phi)),
        'purple',
        'dashed',
      ),
    )
  if (p.samples) curves.push(curve('采样值', st, samples, 'orange', 'stem'))
  const main = plot(
    '时域采样',
    'signal',
    axis(0, 1, 't (s)'),
    axis(-amp * 1.5, amp * 1.5, '幅度'),
    curves,
    { probe: true },
  )
  const idx = range(fs + 1, (i) => i)
  const detail = plot(
    '离散序列',
    'samples',
    axis(0, fs, 'n'),
    axis(-amp * 1.4, amp * 1.4, 'x[n]'),
    [curve('序列', idx, samples, 'orange', 'stem')],
    { probe: true },
  )
  const secondary = alias ? replicas(p) : sampledSpectrum(fs, wave)
  const critical = Math.abs(base) === fs / 2
  return {
    main,
    secondary,
    detail,
    clock: clock(1, 's', 0, 1 / fs),
    readings: [
      ['采样周期', fmt(1000 / fs, 2) + ' ms'],
      ['每周期采样数', fmt(fs / f, 2)],
      [
        alias ? '折叠频率' : '离散基波频率',
        alias ? fmt(Math.abs(base)) + ' Hz' : fmt((TAU * f) / fs) + ' rad/点',
      ],
    ],
    note: alias
      ? critical
        ? '频率恰落在奈奎斯特边界。采样只保留与初相位有关的一部分信息，试着将相位调到 0° 和 90°。'
        : fs <= 2 * f
          ? '采样率低于信号频率的两倍。紫色重建波穿过所有采样点，却对应另一个频率。频谱显示按采样率归一化的谱副本，阴影为基带。'
          : '采样率超过正弦频率的两倍，理想低通可以恢复原信号。逐渐降低采样率，观察谱副本进入基带。'
      : '离散信号在整数序号 n 处取值。频谱基于前 1 秒的样本，采用矩形窗；非正弦波的高次谐波也会发生混叠。',
  }
}
function sampledSpectrum(fs: number, wave: (t: number) => number) {
  const n = 2 ** Math.ceil(Math.log2(fs * 4))
  const { f, amplitudes } = spectrum(
    range(fs, (i) => wave(i / fs)),
    fs,
    0,
    n,
  )
  return frequency(f, amplitudes, '采样频谱')
}
function replicas(p: Params) {
  const { freq: f, fs, amp, phase } = p
  const a = Math.abs(aliasFrequency(f, fs))
  const edge = a === 0 || a === fs / 2
  const lines = new Set<number>()
  for (let k = -2; k <= 2; k++)
    for (const v of [k * fs - a, k * fs + a]) if (Math.abs(v) < 1.51 * fs) lines.add(v)
  const xs = Array.from(lines).sort((u, v) => u - v)
  const height = edge ? amp * Math.abs(Math.sin(rad(phase))) : amp / 2
  return plot(
    '采样谱副本',
    'frequency',
    axis(-1.6 * fs, 1.6 * fs, 'f (Hz)', fs / 2),
    axis(0, amp * 1.2, '幅度'),
    [
      curve(
        '谱副本',
        xs,
        xs.map(() => height),
        'purple',
        'stem',
      ),
    ],
    { band: { from: -fs / 2, to: fs / 2, label: '基带' } },
  )
}
