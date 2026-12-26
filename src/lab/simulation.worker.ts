import { compute, type Job } from './simulate'
self.onmessage = ({ data }: MessageEvent<Job>) => self.postMessage(compute(data))
