import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { generateShopping, getShopping, getShoppingDays, saveShopping } from '../api/household'
import type { ItemStatus, ShoppingItem, ShoppingList } from '../api/household'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { DayPicker, useSelectedDay } from '../components/DayPicker'
import { ActionError, ErrorState, LoadingState } from '../components/RequestState'

const statuses: Record<ItemStatus, string> = {
  needed: 'Needed', purchased: 'Purchased', available: 'Already available',
}

function shoppingText(day: string, items: ShoppingItem[]) {
  return [`Shopping list for ${day}`, ...items.filter((item) => item.name.trim()).map((item) => {
    const amount = item.quantity === null ? ['amount not specified', item.unit] : [item.quantity, item.unit]
    return `- ${item.name.trim()} — ${amount.filter(Boolean).join(' ')} (${statuses[item.status]})`
  })].join('\n')
}

function ShoppingEditor({ list, reload }: { list: ShoppingList; reload: () => void }) {
  const [saved, setSaved] = useState(list)
  const [items, setItems] = useState(list.items)
  const [copyStatus, setCopyStatus] = useState<'copied' | 'manual'>()
  const { busy, error, run } = useAction()
  function change(index: number, patch: Partial<ShoppingItem>) {
    setItems((current) => current.map((item, position) => position === index ? { ...item, ...patch } : item))
    setCopyStatus(undefined)
  }
  const dirty = JSON.stringify(items) !== JSON.stringify(saved.items)
  return (
    <form className="detail-panel editor" onSubmit={(event) => {
      event.preventDefault()
      void run(async () => {
        const next = await saveShopping(saved, items)
        setSaved(next)
        setItems(next.items)
      })
    }}>
      <h2>Shopping list for {list.day}</h2>
      <p>This list is a saved snapshot. Changes to the menu leave the shopping list intact.</p>
      <ActionError error={error} />
      {error?.status === 409 && <button className="button button--secondary" type="button" onClick={reload}>Reload saved list</button>}
      <fieldset disabled={busy} className="editor-fields">
        {items.length === 0 && <p>No items yet. Add an item to start the list.</p>}
        {items.map((item, index) => (
          <div className="editor-row shopping-item" key={item.id}>
            <label>Item {index + 1}<input required value={item.name} onChange={(event) => change(index, { name: event.target.value })} /></label>
            <label>Quantity<input type="number" step="any" min={0} value={item.quantity ?? ''} placeholder="Unknown"
              onChange={(event) => change(index, { quantity: event.target.value === '' ? null : Number(event.target.value) })} /></label>
            <label>Unit<input value={item.unit} onChange={(event) => change(index, { unit: event.target.value })} /></label>
            <label>Status<select aria-label={`Status for item ${index + 1}`} value={item.status} onChange={(event) => change(index, { status: event.target.value as ItemStatus })}>
              {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <button type="button" className="button button--secondary" aria-label={`Remove item ${index + 1}`}
              onClick={() => { setItems(items.filter((_, position) => position !== index)); setCopyStatus(undefined) }}>Remove</button>
          </div>
        ))}
        <div className="editor-actions">
          <button type="button" className="button button--secondary" onClick={() => {
            setItems([...items, { id: crypto.randomUUID(), name: '', quantity: null, unit: '', status: 'needed' }])
            setCopyStatus(undefined)
          }}>Add item</button>
          <button type="submit" className="button" disabled={!dirty}>{busy ? 'Saving…' : 'Save list'}</button>
          <button type="button" className="button button--secondary" disabled={items.length === 0} onClick={() => {
            void Promise.resolve().then(() => navigator.clipboard.writeText(shoppingText(list.day, items)))
              .then(() => setCopyStatus('copied'), () => setCopyStatus('manual'))
          }}>Copy list</button>
        </div>
      </fieldset>
      {!dirty && saved.version !== list.version && <p role="status">Shopping list saved.</p>}
      {copyStatus === 'copied' && <p role="status">Shopping list copied.</p>}
      {copyStatus === 'manual' && <label>Copy this text
        <textarea readOnly rows={6} value={shoppingText(list.day, items)} onFocus={(event) => event.target.select()} />
      </label>}
    </form>
  )
}

function GenerateShopping({ day, onChanged }: { day: string; onChanged: () => void }) {
  const { busy, error, run } = useAction()
  return (
    <section className="detail-panel editor">
      <h2>No shopping list for this date</h2>
      <p>Generate one from the saved menu for {day}.</p>
      <ActionError error={error} />
      <div className="editor-actions">
        <button type="button" className="button" disabled={busy} onClick={() => {
          void run(async () => { await generateShopping(day); onChanged() })
        }}>{busy ? 'Generating…' : 'Generate shopping list'}</button>
        <Link className="button button--secondary" to={`/menus?day=${day}`}>Open daily menu</Link>
        {error?.status === 409 && <button className="button button--secondary" type="button" onClick={onChanged}>Check for saved list</button>}
      </div>
    </section>
  )
}

export function ShoppingPage() {
  const { day, setDay } = useSelectedDay()
  const [version, setVersion] = useState(0)
  const onChanged = () => setVersion((previous) => previous + 1)
  const load = useCallback((signal: AbortSignal) => getShopping(day, signal), [day])
  const { state, retry } = useRecipeRequest(load, version)
  return (
    <>
      <h1>Shopping lists</h1>
      <DayPicker day={day} setDay={setDay} loadDates={getShoppingDays} version={version} />
      {state.status === 'loading' && <LoadingState label="Loading shopping list…" />}
      {state.status === 'error' && (state.error.status === 404 ? <GenerateShopping key={day} day={day} onChanged={onChanged} />
        : <ErrorState title="Could not load the shopping list" message={state.error.message} retry={retry} />)}
      {state.status === 'success' && <ShoppingEditor key={state.data.version} list={state.data} reload={retry} />}
    </>
  )
}
