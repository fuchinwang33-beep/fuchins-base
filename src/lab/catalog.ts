import { clamp } from '../dsp/math'

export const groups = [
  { name: '信号与系统', labs: ['signals', 'convolution', 'series', 'fourier', 'laplace', 'z'] },
  { name: '数字信号处理', labs: ['sampling', 'fft', 'filter'] },
  { name: '调制与传输', labs: ['am', 'fm', 'bpsk', 'qpsk', 'qam16', 'qam64', 'ofdm'] },
  { name: '信道模型', labs: ['awgn', 'rayleigh'] },
  { name: '性能分析', labs: ['constellation', 'eye', 'ber'] },
] as const
export type LabId = (typeof groups)[number]['labs'][number]
export const labIds = groups.flatMap((group) => [...group.labs]) as LabId[]
export const isLab = (id: string): id is LabId => labIds.includes(id as LabId)
export type Params = Record<string, number>

type Common = { key: string; title: string; initial: number }
export type Slider = Common & {
  type: 'slider'
  symbol: string
  min: number
  max: number
  step: number
  unit: string
}
export type Choice = Common & { type: 'choice'; options: readonly string[]; waves: boolean }
export type Switch = Common & { type: 'switch' }
export type Control = Slider | Choice | Switch
export type Lab = {
  title: string
  english: string
  short?: string
  keywords?: string
  controls: Control[]
  switches: Switch[]
  random?: boolean
  seconds?: number
}
function slider(
  key: string,
  title: string,
  symbol: string,
  initial: number,
  min: number,
  max: number,
  step: number,
  unit = '',
): Slider {
  return { type: 'slider', key, title, symbol, initial, min, max, step, unit }
}
function choice(
  key: string,
  title: string,
  options: readonly string[],
  initial = 0,
  waves = false,
): Choice {
  return { type: 'choice', key, title, options, initial, waves }
}
function toggle(key: string, title: string, on = true): Switch {
  return { type: 'switch', key, title, initial: +on }
}
const amp = slider('amp', '振幅', 'A', 1, 0.1, 2, 0.1)
const phase = slider('phase', '初始相位', 'φ', 0, -180, 180, 5, '°')
const pulses = ['矩形', '三角形']
const finitePulses = [...pulses, '斜坡']
const waves = ['方波', '三角波', '锯齿波']
const grid = toggle('grid', '网格线')
const reference = toggle('reference', '参考信号')
const modulation = choice('mode', '调制方式', ['BPSK', 'QPSK', '16QAM', '64QAM'], 2)
const eb = slider('eb', '比特信噪比', 'Eᵦ/N₀', 10, -2, 24, 0.5, 'dB')
const offset = slider('offset', '相位偏移', 'Δφ', 0, -90, 90, 1, '°')
const windowControl = choice('window', '窗函数', ['矩形', 'Hann', 'Hamming', 'Blackman'], 1)
const baseband = slider('fm', '调制频率', 'fₘ', 5, 1, 12, 1, 'Hz')
const carrier = slider('fc', '载波频率', 'f꜀', 50, 25, 100, 1, 'Hz')
const ideal = toggle('ideal', '理想星座点')
const digital = (name: string, english: string): Lab => ({
  title: name + ' 调制',
  english,
  keywords: '数字调制 星座图 格雷码',
  controls: [
    choice('view', '波形显示', ['带通波形', 'I / Q 基带']),
    eb,
    offset,
    slider('cycles', '每符号载波周期', 'L', 3, 1, 6, 1),
    slider('count', '观测符号数', 'N', 1024, 256, 4096, 256),
  ],
  switches: [reference, ideal, grid],
  random: true,
})
export const labs: Record<LabId, Lab> = {
  signals: {
    title: '连续与离散信号',
    english: 'Continuous & Discrete Signals',
    keywords: '时间 序列 采样 正弦',
    controls: [
      choice('shape', '信号类型', [...waves, '正弦波'], 3, true),
      slider('freq', '信号频率', 'f', 3, 1, 15, 1, 'Hz'),
      slider('fs', '采样频率', 'fₛ', 24, 4, 100, 1, 'Hz'),
      amp,
      phase,
    ],
    switches: [toggle('analog', '连续波形'), toggle('samples', '采样序列'), grid],
  },
  convolution: {
    title: '卷积动态演示',
    english: 'Convolution',
    keywords: '滑动 积分 线性系统',
    controls: [
      choice('xshape', '输入脉冲 x(τ)', finitePulses),
      choice('hshape', '冲激响应 h(τ)', finitePulses),
      slider('a', '输入宽度', 'T₁', 1.5, 0.5, 2, 0.1, 's'),
      slider('b', '响应宽度', 'T₂', 1, 0.5, 2, 0.1, 's'),
      amp,
    ],
    switches: [toggle('product', '重叠乘积'), grid],
    seconds: 10,
  },
  series: {
    title: '傅里叶级数',
    english: 'Fourier Series',
    keywords: 'FS 吉布斯 谐波 合成 旋转相量 方波',
    controls: [
      choice('shape', '目标波形', waves, 0, true),
      slider('terms', '谐波项数', 'N', 5, 1, 25, 1),
      slider('freq', '基波频率', 'f₀', 1, 0.5, 5, 0.1, 'Hz'),
      amp,
      phase,
    ],
    switches: [toggle('target', '目标波形'), toggle('components', '各次谐波', false), grid],
    seconds: 12,
  },
  fourier: {
    title: '傅里叶变换',
    english: 'Fourier Transform',
    keywords: 'CTFT FT 时移 相位 频域',
    controls: [
      choice('shape', '脉冲类型', [...pulses, '高斯']),
      slider('width', '脉冲宽度', 'T', 1, 0.2, 3, 0.1, 's'),
      amp,
      slider('delay', '时间偏移', 't₀', 0.5, -2, 2, 0.05, 's'),
      slider('span', '频率上限', 'B', 6, 2, 15, 1, 'Hz'),
    ],
    switches: [toggle('origin', '未平移波形'), grid],
  },
  laplace: {
    title: '拉普拉斯变换与零极点',
    short: '拉普拉斯变换',
    english: 'Laplace Transform',
    keywords: 's 域 零极点 ROC 稳定性',
    controls: [
      slider('sigma', '极点实部', 'σ', -0.8, -4, 0.8, 0.1),
      slider('omega', '极点虚部', 'ω₀', 4, 0.5, 8, 0.1, 'rad/s'),
      slider('zero', '实零点', 'z₀', -2, -4, 4, 0.1),
      slider('time', '观察时长', 'T', 6, 2, 10, 0.5, 's'),
    ],
    switches: [toggle('env', '包络线'), toggle('roc', '收敛域'), grid],
  },
  z: {
    title: 'Z 变换',
    english: 'Z-Transform',
    keywords: '单位圆 零极点 稳定性 收敛域',
    controls: [
      slider('radius', '极点半径', 'r', 0.92, 0.1, 1.2, 0.01),
      slider('angle', '极点辐角', 'θ', 45, 5, 175, 5, '°'),
      slider('zero', '实零点', 'b', 0.5, -1.2, 1.2, 0.05),
      slider('length', '序列长度', 'N', 32, 12, 64, 1),
    ],
    switches: [toggle('circle', '单位圆'), toggle('roc', '收敛域'), grid],
  },
  sampling: {
    title: '采样与混叠',
    english: 'Sampling & Aliasing',
    keywords: '奈奎斯特 重建 Nyquist',
    controls: [
      slider('freq', '信号频率', 'f', 7, 1, 20, 0.5, 'Hz'),
      slider('fs', '采样频率', 'fₛ', 10, 2, 50, 1, 'Hz'),
      amp,
      phase,
    ],
    switches: [toggle('samples', '采样点'), toggle('reconstruct', '重建波形'), grid],
  },
  fft: {
    title: '快速傅里叶变换',
    short: '快速傅里叶变换',
    english: 'Fast Fourier Transform',
    keywords: 'FFT DFT 窗函数 泄漏',
    controls: [
      choice('size', '采样点数 N', ['64', '128', '256', '512', '1024'], 2),
      windowControl,
      slider('f1', '第一频率', 'f₁', 96, 16, 480, 1, 'Hz'),
      slider('f2', '第二频率', 'f₂', 142, 16, 480, 1, 'Hz'),
      slider('ratio', '第二振幅', 'A₂', 0.5, 0, 1, 0.05),
    ],
    switches: [toggle('windowed', '加窗波形'), toggle('db', '分贝显示', false), grid],
  },
  filter: {
    title: '数字滤波器',
    english: 'Digital Filters',
    keywords: 'FIR 低通 高通 窗函数',
    controls: [
      choice('type', '滤波器类型', ['低通', '高通']),
      slider('cutoff', '截止频率', 'f꜀', 140, 32, 460, 4, 'Hz'),
      slider('order', '滤波器阶数', 'M', 32, 4, 96, 2),
      slider('interfere', '第二频率', 'f₂', 280, 96, 480, 4, 'Hz'),
      windowControl,
    ],
    switches: [toggle('input', '输入信号'), grid],
  },
  am: {
    title: 'AM 调幅',
    english: 'Amplitude Modulation',
    keywords: '模拟调制 幅度调制 包络',
    controls: [
      carrier,
      baseband,
      slider('depth', '调幅指数', 'μ', 0.7, 0, 1.5, 0.05),
      slider('time', '观察时长', 'T', 0.5, 0.2, 1, 0.05, 's'),
    ],
    switches: [toggle('env', '包络线'), toggle('demod', '包络检波'), grid],
  },
  fm: {
    title: 'FM 调频',
    english: 'Frequency Modulation',
    keywords: '模拟调制 频率调制 频偏',
    controls: [
      carrier,
      baseband,
      slider('deviation', '最大频偏', 'Δf', 15, 0, 24, 1, 'Hz'),
      slider('time', '观察时长', 'T', 0.5, 0.2, 1, 0.05, 's'),
    ],
    switches: [toggle('message', '调制信号'), toggle('db', '分贝显示', false), grid],
  },
  bpsk: digital('BPSK', 'Binary Phase Shift Keying'),
  qpsk: digital('QPSK', 'Quadrature Phase Shift Keying'),
  qam16: digital('16QAM', '16-QAM'),
  qam64: digital('64QAM', '64-QAM'),
  ofdm: {
    title: 'OFDM',
    english: 'Orthogonal Frequency Division Multiplexing',
    keywords: '正交频分复用 循环前缀 子载波',
    controls: [
      choice('size', '子载波数 N', ['32', '64', '128', '256'], 1),
      choice('cp', '循环前缀', ['无', '1/8', '1/4', '1/2'], 2),
      modulation,
      choice('channel', '信道与均衡', ['平坦', '双径', '双径均衡']),
      slider('snr', '信噪比', 'SNR', 25, 0, 40, 1, 'dB'),
      slider('cfo', '归一化频偏', 'ε', 0, -1, 1, 0.01),
    ],
    switches: [toggle('quad', '虚部信号'), ideal, grid],
    random: true,
  },
  awgn: {
    title: 'AWGN 加性高斯白噪声',
    short: 'AWGN 信道',
    english: 'Additive White Gaussian Noise',
    keywords: '信噪比 随机过程',
    controls: [
      slider('snr', '信噪比', 'SNR', 8, -10, 36, 1, 'dB'),
      slider('freq', '信号频率', 'f', 16, 2, 100, 1, 'Hz'),
      amp,
      slider('n', '观测样本数', 'N', 512, 128, 1024, 64),
    ],
    switches: [reference, toggle('noise', '噪声序列', false), grid],
    random: true,
  },
  rayleigh: {
    title: '瑞利衰落',
    english: 'Rayleigh Fading',
    keywords: '多径 信道 多普勒',
    controls: [
      slider('fd', '最大多普勒频移', 'fᴅ', 20, 1, 100, 1, 'Hz'),
      slider('paths', '散射路径数', 'M', 32, 4, 64, 2),
      slider('time', '观察时长', 'T', 1, 0.2, 4, 0.1, 's'),
      slider('threshold', '衰落门限', 'ρ', 0.4, 0.1, 1.5, 0.05),
    ],
    switches: [toggle('iq', '同相分量', false), toggle('guide', '门限线'), grid],
    random: true,
  },
  constellation: {
    title: '星座图',
    english: 'Constellation Diagram',
    keywords: 'I/Q 相位 EVM QAM PSK',
    controls: [
      modulation,
      eb,
      offset,
      slider('gain', '正交增益', 'Gq', 1, 0.5, 1.5, 0.05),
      slider('count', '符号数', 'N', 2048, 256, 4096, 256),
    ],
    switches: [ideal, toggle('boundaries', '判决边界'), grid],
    random: true,
  },
  eye: {
    title: '眼图',
    english: 'Eye Diagram',
    keywords: '升余弦 ISI 码间串扰 定时',
    controls: [
      slider('beta', '滚降系数', 'α', 0.35, 0, 1, 0.05),
      slider('snr', '抽样点信噪比', 'SNR', 24, 5, 45, 1, 'dB'),
      slider('echo', '回波系数', 'a', 0.05, 0, 0.8, 0.05),
      slider('timing', '定时偏移', 'Δt', 0, -0.5, 0.5, 0.025, 'T'),
      slider('count', '叠加轨迹数', 'N', 120, 20, 240, 10),
    ],
    switches: [toggle('sample', '判决时刻'), grid],
    random: true,
  },
  ber: {
    title: '误码率分析',
    english: 'Bit Error Rate',
    keywords: 'BER Monte Carlo 蒙特卡洛 信噪比',
    controls: [
      modulation,
      choice('channel', '信道模型', ['AWGN', '瑞利衰落']),
      slider('eb', '观测点', 'Eᵦ/N₀', 6, 0, 16, 1, 'dB'),
      choice('count', '每点仿真符号数', ['5k', '20k', '50k', '100k'], 1),
    ],
    switches: [toggle('theory', '理论曲线'), toggle('compare', '对比 BPSK', false), grid],
    random: true,
    seconds: 16,
  },
}

export function defaults(id: LabId): Params {
  const spec = labs[id]
  return Object.fromEntries(
    [...spec.controls, ...spec.switches].map((c) => [c.key, c.initial]).concat([['seed', 42]]),
  )
}
export function normalize(c: Control, value: number) {
  if (!Number.isFinite(value)) return c.initial
  if (c.type === 'slider')
    return +clamp(c.min + Math.round((value - c.min) / c.step) * c.step, c.min, c.max).toFixed(8)
  return clamp(Math.round(value), 0, c.type === 'switch' ? 1 : c.options.length - 1)
}
export function validated(id: LabId, params: Params): Params {
  const spec = labs[id]
  const out = defaults(id)
  for (const c of [...spec.controls, ...spec.switches]) out[c.key] = normalize(c, params[c.key])
  if (id === 'signals' && !out.analog && !out.samples) out.analog = 1
  if (Number.isSafeInteger(params.seed)) out.seed = clamp(params.seed, 1, 1e8)
  return out
}
