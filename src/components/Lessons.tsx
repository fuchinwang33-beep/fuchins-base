import { useEffect, useMemo, useState } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { BookOpen, Check, ChevronDown, CircleCheck, CircleX, Play, RotateCcw, Sigma } from 'lucide-react'
import { lessons } from '../content'
import { type Question, type Step } from '../content/types'
import { labs, type LabId, type Params, defaults } from '../lab/catalog'
import { paramSummary, type Tab } from '../lab/location'
import '../styles/lesson.css'

function MathBlock({ source }: { source: string }) {
  const html = useMemo(
    () => katex.renderToString(source, { displayMode: true, throwOnError: false, trust: false }),
    [source],
  )
  return <div className="equation" dangerouslySetInnerHTML={{ __html: html }} />
}
function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="steps">
      {steps.map(([title, eq, note], i) => (
        <li key={title}>
          <span className="step-index">{i + 1}</span>
          <div>
            <h3>{title}</h3>
            <p>{note}</p>
            <MathBlock source={eq} />
          </div>
        </li>
      ))}
    </ol>
  )
}

function Quiz({ questions, id }: { questions: Question[]; id: LabId }) {
  const key = 'signal.quiz.1.' + id
  // Preserve work through lab and theory visits within this browser tab.
  const [answers, answer] = useState<Record<number, number>>(() => {
    const saved: Record<number, number> = {}
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) ?? '{}')
      questions.forEach((q, i) => {
        if (Number.isInteger(stored?.[i]) && q[1][stored[i]]) saved[i] = stored[i]
      })
    } catch {
      /* Disabled session storage still permits a complete attempt. */
    }
    return saved
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(answers))
    } catch {
      /* Keep state in memory. */
    }
  }, [key, answers])
  const score = questions.filter((q, i) => q[2] === answers[i]).length
  const n = Object.keys(answers).length
  return (
    <section className="lesson glass quiz">
      <div className="lesson-head">
        <h2>
          <CircleCheck size={20} />
          自测练习
        </h2>
        <button type="button" onClick={() => answer({})} className="text-action">
          <RotateCcw size={16} />
          重新作答
        </button>
      </div>
      <div className="score">
        <span>
          已答 {n} / {questions.length}
        </span>
        <progress value={n} max={questions.length} />
        <strong aria-live="polite">答对 {score} 题</strong>
      </div>
      {questions.map(([prompt, options, correct, explanation], i) => {
        const selected = answers[i],
          done = selected !== undefined,
          ok = selected === correct
        return (
          <fieldset key={i}>
            <legend>
              {i + 1}. {prompt}
            </legend>
            {options.map((label, j) => (
              <button
                key={label}
                type="button"
                aria-pressed={selected === j}
                className={
                  'answer' + (done && j === correct ? ' right' : selected === j ? ' wrong' : '')
                }
                onClick={() => {
                  if (!done) answer({ ...answers, [i]: j })
                }}
                aria-disabled={done}
              >
                <span>{'ABC'[j]}</span>
                {label}
                {done && j === correct ? (
                  <Check size={18} />
                ) : selected === j ? (
                  <CircleX size={18} />
                ) : null}
              </button>
            ))}
            {done && (
              <p className={'explain' + (ok ? ' good' : '')} role="status">
                <strong>{ok ? '回答正确' : '正确答案为 ' + 'ABC'[correct]}</strong>
                {explanation}
              </p>
            )}
          </fieldset>
        )
      })}
      {n === questions.length && (
        <button
          type="button"
          className="glass-button"
          onClick={() => {
            answer({})
            window.scrollTo({ top: 0 })
          }}
        >
          <RotateCcw size={16} />
          再练一次
        </button>
      )}
    </section>
  )
}

interface Props {
  id: LabId
  tab: Tab
  params: Params
  apply: (p: Params, progress?: number) => void
}
export default function Lessons({ id, tab, params, apply }: Props) {
  const lesson = lessons[id]!
  const { example } = lesson
  const [show, toggle] = useState(true)
  const isExample = tab === 'example'
  const preset = isExample ? { ...defaults(id), ...example.params } : params
  return (
    <div className="learning" key={tab}>
      {tab === 'quiz' ? (
        <Quiz key={id} id={id} questions={lesson.quiz} />
      ) : isExample ? (
        <article className="lesson glass">
          <h2>
            <BookOpen size={20} />
            典型例题
          </h2>
          <p className="problem">{example.problem}</p>
          <button
            type="button"
            className="step-toggle"
            aria-expanded={show}
            onClick={() => toggle(!show)}
          >
            分步解答 <ChevronDown size={16} />
          </button>
          {show && (
            <>
              <Steps steps={example.steps} />
              <p className="conclusion">
                <CircleCheck size={19} />
                {example.answer}
              </p>
            </>
          )}
        </article>
      ) : (
        <article className="lesson glass">
          <h2>
            <Sigma size={20} />
            核心公式
          </h2>
          <p>{lesson.intro}</p>
          <div className="main-equation">
            <MathBlock source={lesson.formula} />
          </div>
          <p>{lesson.notation}</p>
          <h2 className="derive">公式推导</h2>
          <Steps steps={lesson.derivation} />
        </article>
      )}
      <aside className="glass lesson-side">
        <h2>{isExample ? '例题参数' : '当前参数'}</h2>
        <dl>
          {paramSummary(id, preset).map((s, i) => (
            <div key={i}>
              <dt>{labs[id].controls[i].title}</dt>
              <dd>{s.slice(labs[id].controls[i].title.length)}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          className="glass-button primary"
          onClick={() => apply(preset, isExample ? example.progress : undefined)}
        >
          <Play size={15} fill="currentColor" />
          {isExample ? '在实验中验证' : '返回交互实验'}
        </button>
      </aside>
    </div>
  )
}
