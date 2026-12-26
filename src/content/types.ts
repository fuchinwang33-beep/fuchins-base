import type { Params } from '../lab/catalog'

export type Step = [title: string, math: string, description: string]
export type Example = {
  problem: string
  steps: Step[]
  answer: string
  params: Params
  /** Initial position on this example’s timeline, as a fraction of the visible interval. */
  progress?: number
}
export type Question = [
  prompt: string,
  options: [string, string, string],
  correct: 0 | 1 | 2,
  explanation: string,
]
export interface Lesson {
  intro: string
  formula: string
  notation: string
  derivation: Step[]
  example: Example
  quiz: Question[]
}
