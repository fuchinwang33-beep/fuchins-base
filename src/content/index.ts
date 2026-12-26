import { foundations } from './foundations'
import { transforms } from './transforms'
import { processing } from './processing'
import { analog } from './analog'
import { psk } from './psk'
import { qam } from './qam'
import { channels } from './channels'
import { analysis } from './analysis'
import type { LabId } from '../lab/catalog'
import type { Lesson } from './types'

const m = String.raw
export const lessons: Record<LabId, Lesson> = {
  ...foundations,
  ...transforms,
  ...processing,
  ...analog,
  ...psk,
  ...qam,
  ...channels,
  ...analysis,

  series: {
    intro:
      '周期信号可以分解为频率是基频整数倍的正弦与余弦分量。以零相位、峰值 A 的双极性方波为例，只需保留奇次正弦项。',
    formula: m`x_N(t)=\frac{4A}{\pi}\sum_{k=0}^{N-1}\frac{\sin[(2k+1)(2\pi f_0t+\varphi)]}{2k+1}`,
    notation:
      'N 为非零谐波的项数，最高阶次为 2N−1。φ 是基波的初始相位，改变它会同时平移所有谐波。幅度谱显示正弦项振幅的绝对值。',
    derivation: [
      [
        '从正交投影开始',
        m`b_n=\frac{2}{T}\int_{-T/2}^{T/2}x(t)\sin(n\omega_0 t)\,dt`,
        '一个周期内不同整数倍频率的正弦函数正交，正弦平方的积分为 T/2。两边乘第 n 个基函数再积分，就提取出它的系数。',
      ],
      [
        '利用方波的奇对称性',
        m`b_n=\frac{4A}{T}\int_0^{T/2}\!\!\sin(n\omega_0 t)\,dt=\frac{2A}{n\pi}[1-(-1)^n]`,
        '令初相位为零。奇函数的直流项和余弦项都为零，正弦投影的被积函数为偶函数。偶次项相消，奇次项保留。',
      ],
      [
        '相加与截断',
        m`b_{2k+1}=\frac{4A}{\pi(2k+1)},\qquad b_{2k}=0`,
        '保留前 N 个非零项得到上式。每个向量的长度为对应幅度，角速度为阶次乘以基波角频率。末端纵坐标就是合成值。',
      ],
      [
        '换成三角波或锯齿波',
        m`b_{2k+1}^{\triangle}=\frac{8A(-1)^k}{\pi^2(2k+1)^2},\quad b_n^{\text{saw}}=\frac{2A(-1)^{n+1}}{n\pi}`,
        '对分段线性函数作分部积分。三角波的导数是方波型信号，因此系数多衰减一阶。上升锯齿波在半周期处跳变，奇偶次项都存在。',
      ],
    ],
    example: {
      problem:
        '峰值为 1、基频为 1 Hz 的双极性方波，取前 3 个非零谐波。求 t = 0.25 s 的部分和与最高频率。',
      steps: [
        ['确定非零频率', m`f_k=(2k+1)f_0,\quad k=0,1,2`, '依次为 1、3、5 Hz。最高频率出现在第 3 项。'],
        [
          '代入四分之一周期',
          m`x_3(0.25)=\frac{4}{\pi}\left(1-\frac13+\frac15\right)=\frac{52}{15\pi}`,
          '三项的正弦值分别为 1、−1 和 1。可暂停后在主图测量 0.25 s 处的幅度。',
        ],
      ],
      answer: '合成幅度约为 1.1035，最高频率为 5 Hz。',
      params: { terms: 3 },
      progress: 0.125,
    },
    quiz: [
      [
        '保留方波前 5 个非零谐波，最高阶次是多少？',
        ['5', '9', '10'],
        1,
        '奇次阶数依次是 1、3、5、7、9。',
      ],
      [
        '不断增加方波合成项数，跳变点附近会发生什么？',
        ['过冲区变窄，峰值过冲比例趋于常数', '过冲比例变为零', '基波频率变高'],
        0,
        '吉布斯现象的极限过冲约为跳变量的 8.95%。',
      ],
      [
        '只改变基波初相位，哪一项保持不变？',
        ['各谐波的相位', '波形的过零时刻', '各谐波的幅度'],
        2,
        '公共时移只会改变相位，幅度谱保持不变。',
      ],
    ],
  },
}
