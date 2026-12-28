// Compiles many Sass sources at once, each in one of a few worker threads.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { compileSass } from './helpers.mjs'

if (!isMainThread) {
  parentPort.on('message', (source) => {
    try {
      parentPort.postMessage({ css: compileSass(source) })
    } catch (error) {
      parentPort.postMessage({ error: error.message })
    }
  })
}

export const LANES = Math.min(8, availableParallelism())

// One worker. compile() takes one source at a time.
export function sassWorker() {
  const worker = new Worker(new URL(import.meta.url))
  return {
    compile: (source) =>
      new Promise((resolve, reject) => {
        const failed = (error) => reject(error)
        worker.once('error', failed)
        worker.once('message', ({ css, error }) => {
          worker.off('error', failed)
          if (error) reject(new Error(`${error}\n${source}`))
          else resolve(css)
        })
        worker.postMessage(source)
      }),
    close: () => worker.terminate()
  }
}
