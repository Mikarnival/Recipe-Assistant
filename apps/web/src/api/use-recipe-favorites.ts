import { useRef, useState } from 'react'
import type { RecipeSummary } from '../types/recipe'
import { updateFavorite } from './recipes'

export function useRecipeFavorites() {
  const inFlight = useRef(new Set<string>())
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  async function toggle(recipe: RecipeSummary) {
    if (!navigator.onLine || inFlight.current.has(recipe.id)) return

    inFlight.current.add(recipe.id)
    setPending(new Set(inFlight.current))
    setError('')
    try {
      await updateFavorite(recipe.id, !recipe.is_favorite)
    } catch {
      setError(`Could not update favorites for “${recipe.title}”. Check the list and try again.`)
    } finally {
      inFlight.current.delete(recipe.id)
      setPending(new Set(inFlight.current))
      // Re-read server state even when a write response was lost or invalid.
      setRevision((value) => value + 1)
    }
  }

  return { pending, error, revision, toggle }
}

export type RecipeFavorites = ReturnType<typeof useRecipeFavorites>
