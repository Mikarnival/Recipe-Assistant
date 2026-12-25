import { useEffect, useState } from 'react'
import { RecipeApiError } from './recipes'

type CompletedRequest<T> =
  | { status: 'success'; data: T }
  | { status: 'error'; error: RecipeApiError }

type RequestState<T> = { status: 'loading' } | CompletedRequest<T>

export function useRecipeRequest<T>(load: (signal: AbortSignal) => Promise<T>, revision = 0) {
  const [result, setResult] = useState<{
    load: typeof load
    attempt: number
    revision: number
    state: CompletedRequest<T>
  }>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Reconnect only refreshes reads. Favorite writes have their own explicit action.
    const refresh = () => setAttempt((previous) => previous + 1)
    window.addEventListener('online', refresh)
    return () => window.removeEventListener('online', refresh)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    function finish(state: CompletedRequest<T>) {
      if (!controller.signal.aborted) setResult({ load, attempt, revision, state })
    }

    void load(controller.signal).then(
      (data) => finish({ status: 'success', data }),
      (error: unknown) => finish({
        status: 'error',
        error: error instanceof RecipeApiError ? error : new RecipeApiError('Please try again.'),
      }),
    )
    return () => controller.abort()
  }, [load, attempt, revision])

  const sameQuery = result?.load === load && result.attempt === attempt
  const current = sameQuery && result.revision === revision
  const refreshing = sameQuery && !current && result.state.status === 'success'
  const state: RequestState<T> = current || refreshing ? result.state : { status: 'loading' }

  function retry() {
    setAttempt((previous) => previous + 1)
  }

  return { state, retry, refreshing }
}
