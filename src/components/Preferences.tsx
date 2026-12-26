import { useState } from 'react'
import { Opal } from './Opal'
import { Check, Keyboard, MousePointer2, SlidersHorizontal, Share2, type LucideIcon } from 'lucide-react'
import { finishes, type Theme } from '../styles/palette'
import { Toggle } from './Controls'
import { Dialog } from './Dialog'

interface PreferencesProps {
  close: () => void
  finish: number
  onFinish: (i: number) => void
  motion: boolean
  toggleMotion: () => void
  rotate: boolean
  onRotate: () => void
  theme: Theme
  toggleTheme: () => void
  reduced: boolean
}
export function Preferences({
  close,
  finish,
  onFinish,
  theme,
  motion,
  toggleMotion,
  toggleTheme,
  reduced,
  rotate,
  onRotate,
}: PreferencesProps) {
  const [replay, setReplay] = useState(0)
  return (
    <Dialog title="外观设置" onClose={close}>
      <button
        type="button"
        aria-label="预览珠光动效"
        title="轻触重播"
        className="finish-preview"
        onClick={() => setReplay(replay + 1)}
      >
        <Opal finish={finish} scene={String(replay)} motion={motion} preview />
      </button>
      <h3>玻璃配色</h3>
      <div className="finishes">
        {finishes.map(({ hex, name }, i) => (
          <button type="button" key={name} aria-pressed={finish === i} onClick={() => onFinish(i)}>
            <span
              style={{
                background:
                  'linear-gradient(118deg,' +
                  hex[0] +
                  ' 8%,' +
                  hex[1] +
                  ' 32%,' +
                  hex[2] +
                  ' 51%,' +
                  hex[3] +
                  ' 63%,' +
                  hex[4] +
                  ' 66%,' +
                  hex[6] +
                  ' 85%)',
              }}
            >
              {i === finish && <Check size={19} />}
            </span>
            {name}
          </button>
        ))}
      </div>
      <Toggle title="随实验切换配色" value={rotate} onClick={onRotate} />
      <Toggle title="深色模式" value={theme === 'dark'} onClick={toggleTheme} />
      {!reduced ? (
        <Toggle title="珠光流动与切换动效" value={motion} onClick={toggleMotion} />
      ) : (
        <p>已跟随系统减少动态效果。</p>
      )}
      <p>选择色板可固定配色，轻触上方预览可重播动效。</p>
    </Dialog>
  )
}
const tips: [LucideIcon, string, string][] = [
  [
    SlidersHorizontal,
    '调整实验',
    '拖动滑杆，或点击右侧数值直接输入。重置会恢复本实验的初始参数。随机实验可重新生成样本。',
  ],
  [
    MousePointer2,
    '读图与测量',
    '拖动时域图或进度条定位时刻。点击十字光标后移动鼠标或触摸曲线读数。展开后可放大波形，左右拖动来平移视窗。关闭测量后可拖动零极点、FFT 谱线、滤波器截止线、眼图判决线或瑞利衰落门限。Z 平面在原点有一个固定零点。',
  ],
  [
    Keyboard,
    '键盘操作',
    'Ctrl / ⌘ + K 搜索实验，空格键播放或暂停，左右方向键逐步移动。按 Esc 退出弹窗。',
  ],
  [
    Share2,
    '导出与复现',
    '导出 PNG 保存三幅图及参数，CSV 保存曲线数据。复制实验链接会包含参数、随机种子和当前进度，接收者打开后可从该位置继续。',
  ],
]
export function Help({ close }: { close: () => void }) {
  return (
    <Dialog title="使用帮助" onClose={close}>
      {tips.map(([Icon, title, info]) => (
        <section className="help-item" key={title}>
          <h3>
            <Icon size={17} />
            {title}
          </h3>
          <p>{info}</p>
        </section>
      ))}
    </Dialog>
  )
}
