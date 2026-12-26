import {
  alphabet,
  MODES,
  modName,
  monteCarlo,
  ofdm,
  theoreticalBer,
  transmit,
  type Order,
} from '../dsp/digital'
import { awgn, clarke, eyeDiagram } from '../dsp/channels'
import { db, histogram, meanPower, peak, rad, range, span, TAU, type Complex } from '../dsp/math'
import { spectrum } from '../dsp/fourier'
import { raisedCosine } from '../dsp/systems'
import type { Params } from './catalog'
import {
  axis,
  clock,
  curve,
  fmt,
  frequency,
  nice,
  plane,
  plot,
  polarPlot,
  symmetric,
  type Curve,
  type Plot,
  type Simulation,
} from './plots'

function scatter(p: Params, m: Order, rx: Complex[], title = '接收星座图', limit = 2) {
  const curves = [plane('接收符号', rx)]
  if (p.ideal) curves.push(plane('理想星座', alphabet(m), 'orange', 'ring'))
  return polarPlot(title, curves, limit)
}
function histogramPlot(
  values: number[],
  a: number,
  b: number,
  n: number,
  title: string,
  label: string,
  model?: (x: number) => number,
) {
  const { x, y } = histogram(values, a, b, n)
  const curves = [curve('实测', x, y, 'purple', 'bar')]
  if (model) {
    const u = span(a, b, 401)
    curves.push(curve('理论', u, u.map(model), 'orange', 'dashed'))
  }
  return plot(
    title,
    'histogram',
    axis(a, b, label),
    axis(0, nice(Math.max(...curves.map((c) => peak(c.y))) * 1.15), '概率密度'),
    curves,
  )
}

export function digitalLab(p: Params, mode?: Order): Simulation {
  const m = mode ?? MODES[p.mode]
  const link = transmit(m, p.count, p.eb, rad(p.offset), p.seed, p.gain ?? 1)
  const indices = range(12, (i) => i)
  const constellation = scatter(
    p,
    m,
    link.rx,
    mode ? '接收星座图' : modName(m) + ' 星座图',
    p.eb < 2 ? 3 : p.eb >= 9 && p.offset === 0 && (p.gain ?? 1) === 1 ? 1.6 : 2,
  )
  const order = alphabet(m)
  const observed = indices.map((i) => link.rx[i])
  const shownTx = indices.map((i) => link.tx[i])
  constellation.symbols = indices.map((i) => ({
    sent: link.tx[i],
    received: link.rx[i],
    decision: order[link.output[i]].label,
  }))
  const t = span(0, 12, 1921)
  const sample = (u: number) => Math.min(indices.length - 1, Math.floor(u))
  const wave = (data: Complex[], u: number) => {
    const z = data[Math.min(data.length - 1, Math.floor(u))],
      a = TAU * (p.cycles ?? 2) * u
    return z.re * Math.cos(a) - z.im * Math.sin(a)
  }
  const curves = p.view
    ? [
        curve(
          '同相 I',
          t,
          t.map((v) => observed[sample(v)].re),
        ),
        curve(
          '正交 Q',
          t,
          t.map((v) => observed[sample(v)].im),
          'purple',
        ),
      ]
    : [
        curve(
          '接收波形',
          t,
          t.map((v) => wave(observed, v)),
          'cyan',
          'line',
          true,
        ),
      ]
  if (p.reference) {
    curves.push(
      curve(
        p.view ? '发送 I' : '发送波形',
        t,
        t.map((v) => (p.view ? link.tx[sample(v)].re : wave(shownTx, v))),
        'orange',
        'dashed',
      ),
    )
  }
  const limit = nice(Math.max(...curves.map((c) => peak(c.y)), 1.1) * 1.05)
  const waveform = plot(
    p.view ? '基带信号' : '带通波形',
    'signal',
    axis(0, 12, 't / Tₛ', 2),
    axis(-limit, limit, '幅度'),
    curves,
    { probe: true },
  )
  const real = range(4096, (i) => wave(link.tx, i / 32))
  // The frequency coordinate is normalised to symbols/second (32 samples per symbol).
  const { f, amplitudes } = spectrum(real, 32, 1)
  const secondary = frequency(f, amplitudes, '发送幅度谱', Math.min(16, (p.cycles ?? 2) + 4))
  secondary.x.label = 'f Tₛ'
  const errorVec = link.rx.map((z, i) => Math.hypot(z.re - link.tx[i].re, z.im - link.tx[i].im))
  const error = histogramPlot(
    errorVec,
    0,
    nice(Math.max(0.1, peak(errorVec))),
    32,
    '误差矢量分布',
    '|e|',
  )
  return {
    main: mode ? waveform : constellation,
    secondary: mode ? secondary : error,
    detail: mode ? constellation : waveform,
    clock: clock(12, 'Tₛ'),
    readings: [
      ['每符号比特数', String(Math.log2(m)) + ' bit'],
      ['RMS EVM', fmt(link.evm * 100, 2) + '%'],
      ['实测误码率', fmt(link.ber, 5)],
    ],
    note:
      '星座按单位平均符号能量归一化，采用格雷映射。' +
      (mode
        ? '将比特信噪比调低，观察星座点云扩散。主图显示前 12 个接收符号，噪声在符号内保持不变。发送谱取前 128 个带通符号，使用 Hann 窗。'
        : '打开判决边界，调节相位或正交增益，观察星座跨区判错。带通波形显示前 12 个符号，误码率统计全部符号。') +
      ' 紫色标记跟随时间轴定位接收点。',
  }
}

export function ofdmLab(p: Params): Simulation {
  const n = 32 * 2 ** p.size
  const m = MODES[p.mode]
  const cp = n * [0, 1 / 8, 1 / 4, 1 / 2][p.cp]
  const block = ofdm(n, m, cp, p.snr, p.cfo, p.seed, p.channel as 0 | 1 | 2)
  const x = range(n + cp, (i) => i - cp)
  const curves = [
    curve(
      '同相 I',
      x,
      block.extended.map((z) => z.re),
      'cyan',
      'line',
      true,
    ),
  ]
  if (p.quad)
    curves.push(
      curve(
        '正交 Q',
        x,
        block.extended.map((z) => z.im),
        'purple',
      ),
    )
  const main = plot(
    'OFDM 时域符号',
    'signal',
    axis(-cp, n, 'n'),
    symmetric(curves.flatMap((c) => c.y)),
    curves,
    { probe: true, band: cp ? { from: -cp, to: 0, label: 'CP' } : undefined },
  )
  const k = range(n, (i) => i)
  const magnitude = (z: Complex) => Math.hypot(z.re, z.im)
  const rx = block.recovered.map(magnitude)
  const secondary = plot(
    '子载波频谱',
    'frequency',
    axis(0, n, 'k'),
    axis(0, nice(peak(rx) * 1.1), '幅度'),
    [
      curve('接收', k, rx, 'purple', n < 128 ? 'stem' : 'line', true),
      curve('发送', k, block.bins.map(magnitude), 'orange', 'dots'),
    ],
  )
  const detail = scatter(p, m, block.recovered, '解调星座图', p.snr < 8 ? 3 : 2)
  return {
    main,
    secondary,
    detail,
    clock: clock(n - 1, 'n', -cp, 1),
    readings: [
      ['前缀长度', cp + ' 点'],
      ['峰均比', fmt(block.papr, 2) + ' dB'],
      ['RMS EVM', fmt(block.evm * 100, 2) + '%'],
    ],
    note:
      p.channel === 0
        ? '阴影为从符号尾部复制的循环前缀。在平坦信道中，前缀只改变开销，无法抵消频偏。切换到双径均衡，比较不同前缀长度对星座点的影响。'
        : '第二条路径增益是 0.6，延迟为 ' +
          n / 4 +
          ' 点。' +
          (cp < n / 4
            ? '当前前缀短于信道记忆长度，上一块的尾部会干扰本块。'
            : '前缀足够长，可隔离上一块的干扰。') +
          (p.channel === 2
            ? '各子载波已除以已知信道响应。将频偏设为 0，比较误差矢量。'
            : '当前未均衡。选择双径均衡，观察各子载波的幅相畸变如何被校正。'),
  }
}

export function noiseLab(p: Params): Simulation {
  const fs = 1024,
    n = 4096
  const x = range(n, (i) => p.amp * Math.sin((TAU * p.freq * i) / fs))
  const { noise, output, sigma } = awgn(x, p.snr, p.seed)
  const t = range(p.n, (i) => i / fs)
  const curves = [curve('接收信号', t, output.slice(0, p.n))]
  if (p.reference) curves.push(curve('发送信号', t, x.slice(0, p.n), 'orange', 'dashed'))
  if (p.noise) curves.push(curve('噪声', t, noise.slice(0, p.n), 'purple'))
  const main = plot(
    '加噪波形',
    'signal',
    axis(0, p.n / fs, 't (s)'),
    symmetric(curves.flatMap((c) => c.y)),
    curves,
    { probe: true },
  )
  const { f, amplitudes } = spectrum(output, fs, 1)
  const secondary = frequency(f, amplitudes, '接收幅度谱')
  secondary.y = axis(-100, 10, 'dB')
  secondary.curves[0].y = amplitudes.map((v) => db(v))
  const detail = histogramPlot(
    noise,
    -4 * sigma,
    4 * sigma,
    40,
    '噪声分布',
    'n',
    (v) => Math.exp(-0.5 * (v / sigma) ** 2) / (sigma * Math.sqrt(TAU)),
  )
  return {
    main,
    secondary,
    detail,
    clock: clock((p.n - 1) / fs, 's', 0, 1 / fs),
    readings: [
      ['信号功率', fmt(meanPower(x), 4)],
      ['噪声标准差', fmt(sigma, 4)],
      ['实测信噪比', fmt(10 * Math.log10(meanPower(x) / meanPower(noise)), 2) + ' dB'],
    ],
    note: '信噪比每提高 10 dB，噪声功率减为原来的 1/10。时域样本数只改变观察窗口，频谱和直方图固定统计 4096 点。橙色虚线为高斯概率密度。',
  }
}

export function rayleighLab(p: Params): Simulation {
  const fs = 512,
    n = 8192
  const { re, envelope: r } = clarke(n, fs, p.fd, p.paths, p.seed)
  const x = range(Math.ceil(fs * p.time), (i) => i / fs)
  const curves = [curve('衰落包络', x, r.slice(0, x.length), 'cyan', 'line', true)]
  if (p.iq) curves.push(curve('同相 I', x, re.slice(0, x.length), 'orange', 'dashed'))
  const extent = nice(Math.max(1.5, peak(curves[0].y)) * 1.1)
  const main = plot(
    '信道增益',
    'signal',
    axis(0, p.time, 't (s)'),
    axis(p.iq ? -extent : 0, extent, '增益'),
    curves,
    { probe: true, hLine: p.guide ? p.threshold : undefined },
  )
  const { f, amplitudes } = spectrum(re, fs, 1)
  const secondary = frequency(f, amplitudes, '同相多普勒谱', Math.ceil(p.fd * 1.25))
  secondary.vLine = p.fd
  const detail = histogramPlot(r, 0, 3, 36, '包络分布', '|h|', (v) => 2 * v * Math.exp(-v * v))
  return {
    main,
    secondary,
    detail,
    clock: clock(p.time),
    readings: [
      ['平均功率', fmt(meanPower(r))],
      ['低于门限', fmt((100 * r.filter((v) => v < p.threshold).length) / n, 1) + '%'],
      ['理论概率', fmt(100 * (1 - Math.exp(-(p.threshold ** 2))), 1) + '%'],
    ],
    note: '上下拖动橙色门限线，观察深衰落所占的比例。增大最大多普勒频移，衰落会更快。用 16 秒的同相分量作单边幅度谱，橙色参考线对应最大多普勒频移。路径较少或观测较短时，包络分布会偏离理想瑞利密度。',
  }
}

export function eyeLab(p: Params): Simulation {
  const sps = 40
  const { traces, levels, received } = eyeDiagram(p.count, sps, p.beta, p.snr, p.echo, p.seed)
  const x = span(-1, 1, 2 * sps + 1)
  const curves = traces.map((row, i) => ({
    ...curve('轨迹 ' + (i + 1), x, row, levels[i] < 0 ? 'purple' : 'cyan', 'trace'),
    hideLabel: true,
  }))
  const extent = nice(Math.max(3, peak(received) * 1.04))
  const main = plot(
    '眼图叠加',
    'eye',
    axis(-1, 1, 't / T', 0.25),
    axis(-extent, extent, '幅度'),
    curves,
    { vLine: p.sample ? p.timing : undefined, probe: true },
  )
  const { f, amplitudes } = spectrum(received, sps, 1)
  const secondary = frequency(f, amplitudes, '接收频谱', 2)
  secondary.x.label = 'f T'
  secondary.y = axis(-100, 0, 'dB')
  secondary.curves[0].y = amplitudes.map((v) => db(v))
  const t = span(-3, 3)
  const pulse = t.map((u) => raisedCosine(u, p.beta))
  const detail = plot('等效脉冲', 'response', axis(-3, 3, 't / T'), axis(-0.5, 1.5, '幅度'), [
    curve(
      '含回波',
      t,
      pulse.map((v, i) => v + p.echo * raisedCosine(t[i] - 1, p.beta)),
      'cyan',
      'line',
      true,
    ),
    curve('理想', t, pulse, 'orange', 'dashed'),
  ])
  const samples = traces.map((row) => row[Math.round(sps * (1 + p.timing))])
  const lo = Math.max(...samples.filter((_, i) => levels[i] < 0)),
    hi = Math.min(...samples.filter((_, i) => levels[i] > 0))
  if (p.sample && Number.isFinite(hi - lo)) main.opening = { lo, hi, x: p.timing }
  const errors = samples.filter((v, i) => Math.sign(v) !== levels[i]).length
  return {
    main,
    secondary,
    detail,
    clock: clock(1, 'T', -1, 1 / sps),
    readings: [
      ['样本眼高', Number.isFinite(hi - lo) ? fmt(Math.max(0, hi - lo)) : '—'],
      ['判错次数', errors + ' / ' + p.count],
      ['单边带宽', fmt((1 + p.beta) / 2) + ' /T'],
    ],
    note: '拖动橙色判决线，观察眼高和判错次数。绿色线段表示当前判决时刻正负两组轨迹之间的最小间距。两组重叠时眼高记为 0。脉冲为截断至 ±8T 的升余弦。',
  }
}

// Sweeping the observation point only selects a row. Reuse the last complete
// experiment, not a new independent Monte Carlo draw for each cursor frame.
let lastSweep: { key: string; rows: ReturnType<typeof monteCarlo>[] } | undefined
export function berLab(p: Params): Simulation {
  const m = MODES[p.mode],
    ray = !!p.channel
  const n = [5000, 20000, 50000, 100000][p.count]
  const steps = range(17, (i) => i)
  const key = [m, ray, n, p.seed].join('/')
  if (lastSweep?.key !== key)
    lastSweep = { key, rows: steps.map((eb) => monteCarlo(m, eb, n, p.seed + eb, ray)) }
  const stats = lastSweep.rows
  const measured = stats[p.eb]
  const x = span(0, 16, 161)
  const curves: Curve[] = []
  if (p.theory)
    curves.push(
      curve(
        '理论值',
        x,
        x.map((v) => theoreticalBer(m, v, ray)),
        'cyan',
      ),
    )
  const other = m === 2 ? 16 : 2
  if (p.compare)
    curves.push(
      curve(
        modName(other) + ' 理论',
        x,
        x.map((v) => theoreticalBer(other, v, ray)),
        'purple',
        'dashed',
      ),
    )
  curves.push(
    curve(
      '蒙特卡洛',
      steps,
      stats.map((s) => s.ber),
      'orange',
      'dots',
    ),
  )
  const main = plot(
    '误码率曲线',
    'ber',
    axis(0, 16, 'Eᵦ/N₀ (dB)', 2),
    { ...axis(1e-7, 1, 'BER'), log: true },
    curves,
    { vLine: p.eb, probe: true },
  )
  const selected = transmit(m, 1024, p.eb, 0, p.seed + p.eb, 1, ray)
  const secondary: Plot = plot(
    '各点误比特数',
    'histogram',
    axis(-0.5, 16.5, 'Eᵦ/N₀ (dB)', 4),
    axis(0, nice(peak(stats.map((s) => s.errors)) * 1.1), '比特'),
    [
      curve(
        '误比特',
        steps,
        stats.map((s) => s.errors),
        'purple',
        'bar',
      ),
    ],
    { vLine: p.eb },
  )
  const detail = scatter(
    { ...p, ideal: 1 },
    m,
    selected.rx,
    p.eb + ' dB 星座图',
    ray || p.eb < 2 ? 3 : 2,
  )
  return {
    main,
    secondary,
    detail,
    clock: clock(16, 'dB', 0, 1),
    readings: [
      ['理论 BER', fmt(theoreticalBer(m, p.eb, ray), 6)],
      ['错误 / 比特', measured.errors + ' / ' + measured.bits],
      ['实测 BER', fmt(measured.ber, 6)],
    ],
    note:
      '点按曲线切换观测信噪比。零误码的测量点不在对数坐标上绘制，不能据此认定真实 BER 为零。' +
      (measured.errors === 0
        ? '按独立符号的零错误样本，符号错误率的单侧 95% 上界约为 ' + fmt(3 / n) + '。'
        : '') +
      (ray
        ? '采用已知信道的相干均衡，每个符号独立衰落。'
        : '理论曲线按格雷码各判决区间的高斯概率加权。'),
  }
}
