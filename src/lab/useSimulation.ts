import { useEffect, useRef, useState } from 'react'
import type { LabId, Params } from './catalog'
import type { Experiment } from './plots'
import type { Job, Reply } from './simulate'

// Limit the queue to one running job and one latest request, even during a rapid drag.
export function useSimulation(id: LabId, params: Params) {
  const [result, setResult] = useState<Experiment>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submit = useRef<(id: LabId, p: Params) => void>(() => {})
  useEffect(() => {
    let worker: Worker | undefined
    let current: Job | undefined, next: Job | undefined
    let version = 0,
      alive = true
    function flush() {
      if (!next || current || !alive) return
      current = next
      next = undefined
      if (worker) worker.postMessage(current)
      else {
        const job = current
        import('./simulate')
          .then(({ compute }) => receive(compute(job)))
          .catch(() => receive({ version: job.version, error: '加载仿真引擎失败' }))
      }
    }
    function receive(reply: Reply) {
      if (!alive) return
      current = undefined
      if (reply.version === version) {
        setPending(false)
        setError(reply.error ?? '')
        if (reply.result) setResult(reply.result)
      }
      flush()
    }
    try {
      worker = new Worker(new URL('./simulation.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event: MessageEvent<Reply>) => receive(event.data)
      worker.onerror = (event) => {
        event.preventDefault()
        worker?.terminate()
        worker = undefined
        next = next ?? current
        current = undefined
        flush()
      }
    } catch {
      worker = undefined
    }
    submit.current = (lab, input) => {
      setPending(true)
      next = { id: lab, params: input, version: ++version }
      flush()
    }
    return () => {
      alive = false
      worker?.terminate()
    }
  }, [])
  useEffect(() => submit.current(id, params), [id, params])
  return { experiment: result?.id === id ? result : undefined, error, pending }
}
