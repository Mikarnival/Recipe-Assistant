import { useRef, useState, useSyncExternalStore } from 'react'
import { RecipeApiError } from './recipes'

let pendingActions = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function changePending(change: number) {
  pendingActions += change
  for (const listener of listeners) listener()
}

export function usePendingActions() {
  return useSyncExternalStore(subscribe, () => pendingActions > 0)
}

export function useAction() {
  const active = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<RecipeApiError>()

  async function run(action: () => Promise<void>) {
    if (active.current) return
    active.current = true
    changePending(1)
    setBusy(true)
    setError(undefined)
    try {
      await action()
    } catch (failure) {
      setError(failure instanceof RecipeApiError ? failure : new RecipeApiError('Could not complete the action. Try again.'))
    } finally {
      active.current = false
      changePending(-1)
      setBusy(false)
    }
  }

  return { busy, error, run }
}
