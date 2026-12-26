import { useState } from 'react'
import type { FormEvent } from 'react'
import type { RecipeQuery } from '../types/recipe'

export function LibraryFilters({ query, categories, categoriesUnavailable, onApply, onReset }: {
  query: RecipeQuery
  categories: string[]
  categoriesUnavailable: boolean
  onApply: (query: RecipeQuery) => void
  onReset: () => void
}) {
  const [edit, setEdit] = useState<{ source: RecipeQuery; values: RecipeQuery }>()
  const draft = edit?.source === query ? edit.values : query
  const options = [...new Set([...categories, draft.category].filter((value): value is string => Boolean(value)))]
    .sort((left, right) => left.localeCompare(right))

  function change(values: Partial<RecipeQuery>) {
    setEdit({ source: query, values: { ...draft, ...values } })
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEdit(undefined)
    onApply(draft)
  }

  return (
    <form
      className="library-filters"
      aria-label="Recipe filters"
      onSubmit={apply}
      onReset={(event) => {
        event.preventDefault()
        setEdit(undefined)
        onReset()
      }}
    >
      <label className="library-filters__search">
        <span>Search by title</span>
        <input
          type="search"
          name="q"
          value={draft.q ?? ''}
          autoComplete="off"
          onChange={(event) => change({ q: event.target.value })}
        />
      </label>
      <label>
        <span>Category</span>
        <select name="category" value={draft.category ?? ''} onChange={(event) => change({ category: event.target.value })}>
          <option value="">All categories</option>
          {options.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      <label>
        <span>Sort by</span>
        <select
          name="sort"
          value={draft.sort ?? ''}
          onChange={(event) => {
            const sort = event.target.value
            change({ sort: sort === 'title_asc' || sort === 'title_desc' ? sort : undefined })
          }}
        >
          <option value="">Default order</option>
          <option value="title_asc">Title (A–Z)</option>
          <option value="title_desc">Title (Z–A)</option>
        </select>
      </label>
      <label className="library-filters__checkbox">
        <input
          type="checkbox"
          name="favorite"
          checked={draft.favorite ?? false}
          onChange={(event) => change({ favorite: event.target.checked ? true : undefined })}
        />
        Favorite recipes only
      </label>
      <div className="library-filters__actions">
        <button className="button" type="submit">Apply filters</button>
        <button className="button button--secondary" type="reset">Reset filters</button>
      </div>
      {categoriesUnavailable && (
        <p className="library-filters__notice" role="status">
          Could not load category options. Reset filters to try the full library.
        </p>
      )}
    </form>
  )
}
