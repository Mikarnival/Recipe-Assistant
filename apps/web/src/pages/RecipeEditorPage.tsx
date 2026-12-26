import { useCallback, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { getManagedRecipe, previewRecipe, RecipeApiError, saveRecipe } from '../api/recipes'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { ActionError, ErrorState, LoadingState, NotFound } from '../components/RequestState'
import type { RecipeDraft } from '../types/recipe'
import { classification, cuisines, roles, useLanguage } from '../i18n'

const blankAmount = { name: '', quantity: null, unit: '' }
const blankRecipe: RecipeDraft = {
  title: '', category: '', servings: 2, ingredients: [blankAmount], steps: [{ instruction: '' }],
  preparation_tasks: [], cuisine: null, dish_type: null, tags: [], preparation_minutes: null, cooking_minutes: null,
}

function replaceAt<T>(items: T[], index: number, value: T) {
  return items.map((item, position) => position === index ? value : item)
}

function TextRows({ label, item, values, onChange }: {
  label: string
  item: string
  values: string[]
  onChange: (values: string[]) => void
}) {
  const { t } = useLanguage()
  return (
    <fieldset className="editor-group">
      <legend>{t(label)}</legend>
      {values.map((value, index) => (
        <div className="editor-row" key={index}>
          <label>{t(`${item} {count}`, { count: index + 1 })}
            <textarea rows={2} value={value} required onChange={(event) => onChange(replaceAt(values, index, event.target.value))} />
          </label>
          <button type="button" className="button button--secondary" aria-label={t(`Remove ${item.toLowerCase()} {count}`, { count: index + 1 })}
            onClick={() => onChange(values.filter((_, position) => position !== index))}>{t('Remove')}</button>
        </div>
      ))}
      <button type="button" className="button button--secondary" onClick={() => onChange([...values, ''])}>{t(`Add ${item.toLowerCase()}`)}</button>
    </fieldset>
  )
}

function ClassificationEditor({ label, values, presets, onChange }: {
  label: string; values: string[]; presets: readonly string[]; onChange: (values: string[]) => void
}) {
  const [custom, setCustom] = useState('')
  const { t } = useLanguage()
  function add(value: string) {
    const trimmed = value.trim()
    if (trimmed && !values.some((item) => item.toLowerCase() === trimmed.toLowerCase())) onChange([...values, trimmed])
    setCustom('')
  }
  return <fieldset className="editor-group">
    <legend>{t(label)}</legend>
    <ul className="classification-list">
      {values.map((value) => <li key={value}>
        {classification(value, t)}
        <button type="button" aria-label={t('Remove {name}', { name: classification(value, t) })}
          onClick={() => onChange(values.filter((item) => item !== value))}>×</button>
      </li>)}
    </ul>
    <label>{t('Choose a built-in value')}
      <select value="" onChange={(event) => add(event.target.value)}>
        <option value="">—</option>
        {presets.filter((value) => !values.includes(value)).map((value) => <option key={value} value={value}>{t(value)}</option>)}
      </select>
    </label>
    <div className="editor-row">
      <label>{t('Custom label')}<input value={custom} onChange={(event) => setCustom(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(custom) } }} /></label>
      <button type="button" className="button button--secondary" disabled={!custom.trim()} onClick={() => add(custom)}>{t('Add label')}</button>
    </div>
  </fieldset>
}

function RecipeEditor({ initial, id }: { initial: RecipeDraft; id?: string }) {
  const [draft, setDraft] = useState(initial)
  const { t } = useLanguage()
  const selectedCuisines = draft.cuisines ?? (draft.cuisine ? [draft.cuisine] : [])
  const selectedRoles = draft.menu_roles ?? (draft.dish_type ? [draft.dish_type] : [])
  const [servings, setServings] = useState(String(initial.servings))
  const [tags, setTags] = useState(initial.tags.join('\n'))
  const [times, setTimes] = useState({
    preparation_minutes: initial.preparation_minutes?.toString() ?? '',
    cooking_minutes: initial.cooking_minutes?.toString() ?? '',
  })
  const { busy, error, run } = useAction()
  const { search } = useLocation()
  const navigate = useNavigate()
  const save = () => run(async () => {
    const saved = await saveRecipe({
      ...draft, servings: Number(servings),
      cuisines: selectedCuisines, menu_roles: selectedRoles,
      tags: tags.split('\n').map((tag) => tag.trim()).filter(Boolean),
      preparation_minutes: times.preparation_minutes === '' ? null : Number(times.preparation_minutes),
      cooking_minutes: times.cooking_minutes === '' ? null : Number(times.cooking_minutes),
    }, id)
    navigate({ pathname: `/recipes/${encodeURIComponent(saved.id)}`, search })
  })
  const update = (change: Partial<RecipeDraft>) => setDraft((current) => ({ ...current, ...change }))
  return (
    <form className="detail-panel editor" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <ActionError error={error} />
      <fieldset disabled={busy} className="editor-fields">
        <div className="editor-grid">
          <label>{t('Title')}<input required value={draft.title} onChange={(event) => update({ title: event.target.value })} /></label>
          <label>{t('Category')}<input required value={draft.category} onChange={(event) => update({ category: event.target.value })} /></label>
          <label>{t('Servings')}<input required type="number" min={1} max={10000} value={servings} onChange={(event) => setServings(event.target.value)} /></label>
          {(['preparation_minutes', 'cooking_minutes'] as const).map((field) => (
            <label key={field}>{t(field === 'preparation_minutes' ? 'Preparation time (minutes)' : 'Cooking time (minutes)')}
              <input type="number" min={0} value={times[field]} onChange={(event) => setTimes({ ...times, [field]: event.target.value })} />
            </label>
          ))}
          <label>{t('Descriptive tags')} · {t('One per line')}<textarea rows={2} value={tags} onChange={(event) => setTags(event.target.value)} /></label>
        </div>
        <div className="editor-grid">
          <ClassificationEditor label="Cuisines" values={selectedCuisines} presets={cuisines} onChange={(values) => update({ cuisines: values })} />
          <ClassificationEditor label="Menu roles" values={selectedRoles} presets={roles} onChange={(values) => update({ menu_roles: values })} />
        </div>
        <fieldset className="editor-group">
          <legend>{t('Ingredients')}</legend>
          <p>{t('Leave quantity blank when it is unknown.')}</p>
          {draft.ingredients.map((amount, index) => (
            <div className="editor-row" key={index}>
              <label>{t('Ingredient {count}', { count: index + 1 })}<input required value={amount.name} onChange={(event) => update({
                ingredients: replaceAt(draft.ingredients, index, { ...amount, name: event.target.value }),
              })} /></label>
              <label>{t('Quantity')}<input type="number" step="any" min={0} value={amount.quantity ?? ''} onChange={(event) => update({
                ingredients: replaceAt(draft.ingredients, index, { ...amount, quantity: event.target.value === '' ? null : Number(event.target.value) }),
              })} /></label>
              <label>{t('Unit')}<input required={amount.quantity !== null} value={amount.unit} onChange={(event) => update({
                ingredients: replaceAt(draft.ingredients, index, { ...amount, unit: event.target.value }),
              })} /></label>
              <button type="button" className="button button--secondary" aria-label={t('Remove ingredient {count}', { count: index + 1 })}
                onClick={() => update({ ingredients: draft.ingredients.filter((_, position) => position !== index) })}>{t('Remove')}</button>
            </div>
          ))}
          <button type="button" className="button button--secondary" onClick={() => update({ ingredients: [...draft.ingredients, blankAmount] })}>{t('Add ingredient')}</button>
        </fieldset>
        <TextRows label="Preparation" item="Task" values={draft.preparation_tasks} onChange={(preparation_tasks) => update({ preparation_tasks })} />
        <TextRows label="Cooking steps" item="Step" values={draft.steps.map((step) => step.instruction)}
          onChange={(steps) => update({ steps: steps.map((instruction) => ({ instruction })) })} />
        <div className="editor-actions">
          <button type="submit" className="button">{t(busy ? 'Saving…' : 'Save recipe')}</button>
          <Link className="button button--secondary" to={{ pathname: id ? `/recipes/${encodeURIComponent(id)}` : '/', search }}>{t('Cancel')}</Link>
        </div>
      </fieldset>
    </form>
  )
}

function ExistingEditor({ id }: { id: string }) {
  const load = useCallback((signal: AbortSignal) => getManagedRecipe(id, signal), [id])
  const { state, retry } = useRecipeRequest(load)
  if (state.status === 'loading') return <LoadingState label="Loading recipe…" />
  if (state.status === 'error') return state.error.status === 404 ? <NotFound recipe />
    : <ErrorState title="Could not load recipe" message={state.error.message} retry={retry} />
  const { id: recipeId, is_favorite: _favorite, ...draft } = state.data
  return <RecipeEditor id={recipeId} initial={draft} />
}

export function RecipeEditorPage() {
  const { recipeId } = useParams()
  const { t } = useLanguage()
  return <><h1>{t(recipeId ? 'Edit recipe' : 'Create recipe')}</h1>
    {recipeId ? <ExistingEditor key={recipeId} id={recipeId} /> : <RecipeEditor initial={blankRecipe} />}
  </>
}

export function RecipeImportPage() {
  const { t } = useLanguage()
  const [source, setSource] = useState('')
  const [preview, setPreview] = useState<RecipeDraft>()
  const file = useRef<HTMLInputElement>(null)
  const { busy, error, run } = useAction()
  return (
    <>
      <h1>{t('Import a JSON recipe')}</h1>
      <form className="detail-panel editor" onSubmit={(event) => {
        event.preventDefault()
        setPreview(undefined)
        void run(async () => {
          let data: unknown
          try { data = JSON.parse(source) } catch { throw new RecipeApiError('The recipe must be valid JSON.') }
          setPreview(await previewRecipe(data))
        })
      }}>
        <p>{t('Choose a JSON file or paste a recipe. Review the result before saving it as a new recipe.')}</p>
        <label>{t('Recipe JSON file')}<input ref={file} type="file" accept=".json,application/json" disabled={busy}
          onChange={() => { void run(async () => {
            const selected = file.current?.files?.[0]
            if (selected) {
              if (selected.size > 1_000_000) throw new RecipeApiError('Choose a JSON file under 1 MB.')
              setSource(await selected.text())
              setPreview(undefined)
            }
          }) }} /></label>
        <label>{t('Recipe JSON')}<textarea rows={8} required value={source} disabled={busy}
          onChange={(event) => { setSource(event.target.value); setPreview(undefined) }} /></label>
        <button className="button" disabled={busy} type="submit">{t('Review recipe')}</button>
        <ActionError error={error} />
      </form>
      {preview && <section><h2>{t('Review and save')}</h2><RecipeEditor initial={preview} /></section>}
    </>
  )
}
