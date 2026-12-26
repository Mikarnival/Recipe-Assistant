import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { generateShopping, getReconciliation, getShopping, getShoppingDays, reconcileShopping, saveShopping } from '../api/household'
import type { ItemStatus, Reconciliation, ShoppingItem, ShoppingList } from '../api/household'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { DayPicker, useSelectedDay } from '../components/DayPicker'
import { IngredientAmounts } from '../components/IngredientAmounts'
import { ActionError, ErrorState, LoadingState } from '../components/RequestState'
import { useLanguage } from '../i18n'

const statuses: Record<ItemStatus, string> = {
  needed: 'Needed', purchased: 'Purchased', available: 'Already available',
}

function ReconciliationPanel({ preview, dirty, busy, onApply }: {
  preview: Reconciliation; dirty: boolean; busy: boolean; onApply: () => void
}) {
  const { t } = useLanguage()
  return (
    <details className="detail-panel requirement-panel" open>
      <summary>{t('Review menu changes')}</summary>
      <p>{t('Menu changes are ready to review.')}</p>
      {preview.legacy && <p>{t('The original ingredient sources for this list are unavailable. Existing items will be kept.')}</p>}
      <div className="editor-grid">
        <section><h3>{t('Previous requirements')}</h3><IngredientAmounts amounts={preview.previous} /></section>
        <section><h3>{t('Current requirements')}</h3><IngredientAmounts amounts={preview.requirements} /></section>
      </div>
      <h3>{t('Proposed shopping list')}</h3>
      {preview.proposed.length ? <ul className="shopping-rows">
        {preview.proposed.map((item) => <li key={item.id}>
          <strong>{item.name}</strong> · {item.quantity ?? t('Amount not specified')} {item.unit} · {t(statuses[item.status])}
        </li>)}
      </ul> : <p>{t('No remaining items.')}</p>}
      {dirty && <p>{t('Save shopping edits before applying menu changes.')}</p>}
      <button className="button" type="button" disabled={dirty || busy} onClick={onApply}>{t('Apply reconciliation')}</button>
    </details>
  )
}

function ShoppingEditor({ list, reload }: { list: ShoppingList; reload: () => void }) {
  const [saved, setSaved] = useState(list)
  const [items, setItems] = useState(list.items)
  const [editing, setEditing] = useState<string>()
  const [remainingOnly, setRemainingOnly] = useState(false)
  const [grouped, setGrouped] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [manualCopy, setManualCopy] = useState('')
  const [revision, setRevision] = useState(0)
  const { busy, error, run } = useAction()
  const { t } = useLanguage()
  const loadPreview = useCallback((signal: AbortSignal) => getReconciliation(list.day, signal), [list.day])
  const preview = useRecipeRequest(loadPreview, revision)

  function change(id: string, patch: Partial<ShoppingItem>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item))
    setCopyStatus('')
    setManualCopy('')
  }

  const dirty = JSON.stringify(items) !== JSON.stringify(saved.items)
  const visible = items.map((item, index) => ({ item, index }))
    .filter(({ item }) => !remainingOnly || item.status === 'needed' || item.id === editing)
  const groupedRows = new Map<string | null, typeof visible>()
  for (const row of visible) {
    const key = grouped ? row.item.group?.trim() || null : null
    const existing = groupedRows.get(key)
    if (existing) existing.push(row)
    else groupedRows.set(key, [row])
  }
  const remaining = items.filter((item) => item.status === 'needed' && item.name.trim())

  function accept(next: ShoppingList) {
    setSaved(next)
    setItems(next.items)
    setEditing(undefined)
    setCopyStatus('')
    setManualCopy('')
    setRevision((value) => value + 1)
  }

  async function share(shareRemaining: boolean) {
    const title = t(shareRemaining ? 'Remaining shopping items for {day}' : 'Shopping list for {day}', { day: list.day })
    const text = [title, ...(shareRemaining ? remaining : items).filter((item) => item.name.trim()).map((item) => {
      const amount = [item.quantity === null ? t('amount not specified') : item.quantity, item.unit].filter(Boolean).join(' ')
      return `- ${item.name.trim()} — ${amount}${shareRemaining ? '' : ` (${t(statuses[item.status])})`}`
    })].join('\n')
    setCopyStatus('')
    setManualCopy('')
    if (shareRemaining && navigator.share) {
      try {
        await navigator.share({ title, text })
        return
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopyStatus(shareRemaining ? 'Remaining shopping items copied.' : 'Shopping list copied.')
    } catch {
      setManualCopy(text)
    }
  }

  return (
    <form className="detail-panel editor" onSubmit={(event) => {
      event.preventDefault()
      void run(async () => accept(await saveShopping(saved, items)))
    }}>
      <h2>{t('Shopping list for {day}', { day: list.day })}</h2>
      <ActionError error={error} />
      {error?.status === 409 && <button className="button button--secondary" type="button" onClick={reload}>{t('Reload saved list')}</button>}
      {preview.state.status === 'error' && <ErrorState title="Could not check for menu changes" message={preview.state.error.message} retry={preview.retry} />}
      {preview.state.status === 'success' && preview.state.data && <ReconciliationPanel preview={preview.state.data}
        busy={busy || preview.refreshing} dirty={dirty} onApply={() => {
          if (preview.state.status !== 'success' || !preview.state.data) return
          const current = preview.state.data
          void run(async () => accept(await reconcileShopping(list.day, current)))
        }} />}
      <fieldset disabled={busy} className="editor-fields">
        <label className="shopping-filter">
          <input type="checkbox" checked={remainingOnly} onChange={(event) => setRemainingOnly(event.target.checked)} />
          {t('Show remaining only')}
        </label>
        <label className="shopping-filter">
          <input type="checkbox" checked={grouped} onChange={(event) => setGrouped(event.target.checked)} />
          {t('Group items')}
        </label>
        {items.length === 0 && <p>{t('No items yet. Add an item to start the list.')}</p>}
        {items.length > 0 && visible.length === 0 && <p>{t('No remaining items.')}</p>}
        {[...groupedRows].map(([group, rows]) => <section key={group ?? ''}>
          {grouped && <h3>{group ?? t('Ungrouped')}</h3>}
          <ul className="shopping-rows">{rows.map(({ item, index }) => (
            <li key={item.id} className="shopping-row">
              {editing === item.id ? (
                <div className="editor-row shopping-item">
                  <label>{t('Item {count}', { count: index + 1 })}<input required value={item.name} onChange={(event) => change(item.id, { name: event.target.value })} /></label>
                  <label>{t('Quantity')}<input type="number" step="any" min={0} value={item.quantity ?? ''} placeholder={t('Unknown')}
                    onChange={(event) => change(item.id, { quantity: event.target.value === '' ? null : Number(event.target.value) })} /></label>
                  <label>{t('Unit')}<input value={item.unit} onChange={(event) => change(item.id, { unit: event.target.value })} /></label>
                  <label>{t('Ingredient group')}<input value={item.group ?? ''}
                    onChange={(event) => change(item.id, { group: event.target.value.trim() ? event.target.value : null })} /></label>
                  <label>{t('Status')}<select aria-label={t('Status for item {count}', { count: index + 1 })} value={item.status}
                    onChange={(event) => change(item.id, { status: event.target.value as ItemStatus })}>
                    {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                  </select></label>
                  <button type="button" className="button button--secondary" disabled={!item.name.trim()} onClick={() => setEditing(undefined)}>{t('Done editing')}</button>
                </div>
              ) : (
                <div className="shopping-readable">
                  <strong>{item.name}</strong>
                  <span>{item.quantity ?? t('Amount not specified')} {item.unit}</span>
                  {!grouped && item.group && <span>{item.group}</span>}
                  <label className="shopping-filter">
                    <input type="checkbox" aria-label={t('Purchased {name}', { name: item.name })} checked={item.status === 'purchased'}
                      onChange={(event) => change(item.id, { status: event.target.checked ? 'purchased' : 'needed' })} />
                    {t('Purchased')}
                  </label>
                  <button type="button" className="button button--secondary" aria-pressed={item.status === 'available'}
                    aria-label={t('Already available {name}', { name: item.name })}
                    onClick={() => change(item.id, { status: item.status === 'available' ? 'needed' : 'available' })}>{t('Already available')}</button>
                  <button type="button" className="button button--secondary" aria-label={t('Edit {name}', { name: item.name })}
                    onClick={() => setEditing(item.id)}>{t('Edit item')}</button>
                </div>
              )}
              <button type="button" className="button button--secondary" aria-label={t('Remove item {count}', { count: index + 1 })}
                onClick={() => { setItems(items.filter((row) => row.id !== item.id)); setCopyStatus(''); setManualCopy('') }}>{t('Remove')}</button>
            </li>
          ))}</ul>
        </section>)}
        <div className="editor-actions">
          <button type="button" className="button button--secondary" onClick={() => {
            const id = crypto.randomUUID()
            setItems([...items, { id, name: '', quantity: null, unit: '', status: 'needed' }])
            setEditing(id)
            setCopyStatus('')
            setManualCopy('')
          }}>{t('Add item')}</button>
          <button type="submit" className="button" disabled={!dirty || items.some((item) => !item.name.trim())}>{t(busy ? 'Saving…' : 'Save list')}</button>
          <button type="button" className="button button--secondary" disabled={!items.some((item) => item.name.trim())}
            onClick={() => { void share(false) }}>{t('Copy list')}</button>
          <button type="button" className="button button--secondary" disabled={remaining.length === 0}
            onClick={() => { void share(true) }}>{t('Share Shopping List')}</button>
        </div>
      </fieldset>
      {!dirty && saved.version !== list.version && <p role="status">{t('Shopping list saved.')}</p>}
      {copyStatus && <p role="status">{t(copyStatus)}</p>}
      {manualCopy && <label>{t('Copy this text')}
        <textarea readOnly rows={6} value={manualCopy} onFocus={(event) => event.target.select()} />
      </label>}
    </form>
  )
}

function GenerateShopping({ day, onChanged }: { day: string; onChanged: () => void }) {
  const { busy, error, run } = useAction()
  const { t } = useLanguage()
  return (
    <section className="detail-panel editor">
      <h2>{t('No shopping list for this date')}</h2>
      <p>{t('Generate one from the saved menu for {day}.', { day })}</p>
      <ActionError error={error} />
      <div className="editor-actions">
        <button type="button" className="button" disabled={busy} onClick={() => {
          void run(async () => { await generateShopping(day); onChanged() })
        }}>{t(busy ? 'Generating…' : 'Generate shopping list')}</button>
        <Link className="button button--secondary" to={`/menus?day=${day}`}>{t('Open daily menu')}</Link>
        {error?.status === 409 && <button className="button button--secondary" type="button" onClick={onChanged}>{t('Check for saved list')}</button>}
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
  const { t } = useLanguage()
  return (
    <>
      <h1>{t('Shopping lists')}</h1>
      <DayPicker day={day} setDay={setDay} loadDates={getShoppingDays} version={version} />
      {state.status === 'loading' && <LoadingState label="Loading shopping list…" />}
      {state.status === 'error' && (state.error.status === 404 ? <GenerateShopping key={day} day={day} onChanged={onChanged} />
        : <ErrorState title="Could not load the shopping list" message={state.error.message} retry={retry} />)}
      {state.status === 'success' && <ShoppingEditor key={state.data.version} list={state.data} reload={retry} />}
    </>
  )
}
