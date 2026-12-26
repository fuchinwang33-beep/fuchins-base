import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Dices, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { labs, normalize, type LabId, type Slider, type Params } from '../lab/catalog'

function Wave({ n }: { n: number }) {
  return (
    <svg
      viewBox="0 0 40 20"
      width="37"
      height="21"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          [
            'M2 16H6V4H15V16H24V4H33V16H38',
            'M2 13L10 3L20 17L30 3L38 13',
            'M2 16L14 4V16L26 4V16L38 4',
            'M2 10C8-5 14 25 20 10S32 25 38 10',
          ][n]
        }
      />
    </svg>
  )
}
function Track({
  control: c,
  value,
  set,
}: {
  control: Slider
  value: number
  set: (value: number) => void
}) {
  const [draft, edit] = useState<string>()
  const digits = String(c.step).split('.')[1]?.length ?? 0
  function finish() {
    if (draft?.trim() && Number.isFinite(Number(draft))) set(normalize(c, Number(draft)))
    edit(undefined)
  }
  function keys(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') e.currentTarget.blur()
    if (e.key === 'Escape') {
      edit(undefined)
      e.stopPropagation()
    }
    if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      const base = draft?.trim() && isFinite(Number(draft)) ? Number(draft) : value
      const v = normalize(c, base + (e.key === 'ArrowUp' ? 1 : -1) * c.step)
      edit(v.toFixed(digits))
      set(v)
    }
  }
  return (
    <div className="track">
      <div className="param-row">
        <label htmlFor={'slider-' + c.key}>
          {c.title} <i>{c.symbol}</i>
        </label>
        <span className="num">
          <input
            className="value-input"
            type="text"
            inputMode="decimal"
            aria-label={c.title + '数值'}
            value={draft ?? value.toFixed(digits)}
            title={c.min + ' – ' + c.max + ' ' + c.unit}
            style={{
              width: Math.max(2, Math.min(8, (draft ?? value.toFixed(digits)).length)) + 0.2 + 'ch',
            }}
            onFocus={(e) => e.target.select()}
            onChange={(e) => edit(e.target.value)}
            onBlur={finish}
            onKeyDown={keys}
          />
          {c.unit && <span>{c.unit}</span>}
        </span>
      </div>
      <input
        type="range"
        className="range"
        min={c.min}
        max={c.max}
        step={c.step}
        style={{ '--pct': ((value - c.min) / (c.max - c.min)) * 100 + '%' } as CSSProperties}
        id={'slider-' + c.key}
        value={value}
        aria-label={c.title}
        aria-valuetext={value + ' ' + c.unit}
        onChange={(e) => {
          edit(undefined)
          set(+e.currentTarget.value)
        }}
      />
    </div>
  )
}

export function Toggle({
  title,
  value,
  onClick,
}: {
  title: string
  value: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className="toggle" role="switch" aria-checked={value} onClick={onClick}>
      {title}
      <span className="switch" aria-hidden>
        <span />
      </span>
    </button>
  )
}

type Props = { id: LabId; params: Params; change: (v: Params) => void; reset: () => void }
export function Controls({ id, params, change, reset }: Props) {
  const spec = labs[id]
  return (
    <section className={'glass controls' + (spec.controls.length > 5 ? ' dense' : '')}>
      <div className="card-heading">
        <h2>
          <SlidersHorizontal size={19} className="heading-icon" />
          参数控制
        </h2>
        <button type="button" className="text-action" title="重置所有参数" onClick={reset}>
          <RotateCcw size={15} />
          重置
        </button>
      </div>
      <div className="param-body">
        <div className="params">
          {spec.controls.map((c) =>
            c.type === 'slider' ? (
              <Track key={c.key} control={c} value={params[c.key]} set={(v) => change({ [c.key]: v })} />
            ) : c.type === 'choice' ? (
              <div key={c.key} className={'choice' + (c.waves ? ' waveform' : '')}>
                <div className="param-row">{c.title}</div>
                <div
                  className={
                    'choices count-' +
                    c.options.length +
                    (c.options.join('').length > 20 ? ' wrap-choices' : '')
                  }
                  role="group"
                  aria-label={c.title}
                >
                  {c.options.map((label, i) => (
                    <button
                      type="button"
                      key={label}
                      aria-pressed={params[c.key] === i}
                      onClick={() => change({ [c.key]: i })}
                    >
                      {c.waves && <Wave n={i} />}
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null,
          )}
        </div>
        <div className="display-controls">
          <h3>显示选项</h3>
          {spec.switches.map((c) => (
            <Toggle
              key={c.key}
              title={c.key === 'compare' && params.mode === 0 ? '对比 16QAM' : c.title}
              value={!!params[c.key]}
              onClick={() => change({ [c.key]: Number(!params[c.key]) })}
            />
          ))}
          {spec.random && (
            <button
              type="button"
              className="glass-button regenerate"
              title={'当前种子 ' + params.seed}
              onClick={() => change({ seed: (params.seed % 100000000) + 1 })}
            >
              <Dices size={17} />
              重新生成样本
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
