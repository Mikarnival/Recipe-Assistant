import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import { deleteShopping, generateShopping, getReconciliation, getShopping, getShoppingDays, reconcileShopping, saveShopping } from '../api/household'
import type { Reconciliation, ShoppingItem, ShoppingList } from '../api/household'
import { RecipeApiError } from '../api/recipes'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { DayPicker, useSelectedDay } from '../components/DayPicker'
import { IngredientAmounts } from '../components/IngredientAmounts'
import { ActionError, ErrorState, LoadingState } from '../components/RequestState'
import { ShoppingItemActions, ShoppingItemForm, ShoppingRows, shoppingStatuses } from '../components/ShoppingItems'
import { ShoppingShare } from '../components/ShoppingShare'
import { ShoppingSheet } from '../components/ShoppingSheet'
import { useLanguage } from '../i18n'
import { shoppingUnit } from '../shopping-unit'

function ReconciliationPanel({ preview, dirty, busy, onApply }: {
  preview: Reconciliation; dirty: boolean; busy: boolean; onApply: () => void
}) {
  const { t, language } = useLanguage()
  const displayUnit = (amount: Reconciliation['previous'][number]) => ({
    ...amount, unit: shoppingUnit(amount.unit, language),
  })
  return (
    <details className="detail-panel requirement-panel" open>
      <summary>{t('Review menu changes')}</summary>
      <p>{t('Menu changes are ready to review.')}</p>
      {preview.legacy && <p>{t('The original ingredient sources for this list are unavailable. Existing items will be kept.')}</p>}
      <div className="editor-grid">
        <section><h3>{t('Previous requirements')}</h3><IngredientAmounts amounts={preview.previous.map(displayUnit)} /></section>
        <section><h3>{t('Current requirements')}</h3><IngredientAmounts amounts={preview.requirements.map(displayUnit)} /></section>
      </div>
      <h3>{t('Proposed shopping list')}</h3>
      {preview.proposed.length ? <ul className="shopping-rows">
        {preview.proposed.map((item) => <li key={item.id}>
          <strong>{item.name}</strong> · {item.quantity ?? t('Amount not specified')} {shoppingUnit(item.unit, language)} · {t(shoppingStatuses[item.status])}
        </li>)}
      </ul> : <p>{t('No remaining items.')}</p>}
      {dirty && <p>{t('Save shopping edits before applying menu changes.')}</p>}
      <button className="button" type="button" disabled={dirty || busy} onClick={onApply}>{t('Apply reconciliation')}</button>
    </details>
  )
}

function DeleteShoppingDialog({ list, onClose, onDeleted, onReload }: {
  list: ShoppingList; onClose: () => void; onDeleted: () => void; onReload: () => void
}) {
  const { t } = useLanguage()
  const { busy, error, run } = useAction()

  function confirm() {
    void run(async () => {
      try {
        await deleteShopping(list)
      } catch (failure) {
        if (!(failure instanceof RecipeApiError && failure.status === 404)) throw failure
      }
      onDeleted()
    })
  }

  return (
    <ShoppingSheet title={t('Delete shopping list?')} onClose={() => { if (!busy) onClose() }}>
      <p>{t('Delete the shopping list for {day} and all its items? The daily menu and recipes will be kept.', { day: list.day })}</p>
      <ActionError error={error} />
      <div className="editor-actions">
        <button type="button" className="button button--secondary" disabled={busy} onClick={onClose}>{t('Cancel')}</button>
        {error?.status === 409
          ? <button type="button" className="button" onClick={onReload}>{t('Reload saved list')}</button>
          : <button type="button" className="button button--danger" disabled={busy} onClick={confirm}>
            {t(busy ? 'Deleting…' : 'Confirm delete shopping list')}
          </button>}
      </div>
    </ShoppingSheet>
  )
}

function ShoppingEditor({ list, reload, onChanged }: { list: ShoppingList; reload: () => void; onChanged: () => void }) {
  const [saved, setSaved] = useState(list)
  const [items, setItems] = useState(list.items)
  const [sheet, setSheet] = useState<{ kind: 'add' | 'share' | 'list-actions' | 'delete' } | { kind: 'edit' | 'actions'; item: ShoppingItem }>()
  const [removed, setRemoved] = useState(false)
  const [remainingOnly, setRemainingOnly] = useState(false)
  const [grouped, setGrouped] = useState(false)
  const [revision, setRevision] = useState(0)
  const listHeading = useRef<HTMLHeadingElement>(null)
  const { busy, error, run } = useAction()
  const { t } = useLanguage()
  const loadPreview = useCallback((signal: AbortSignal) => getReconciliation(list.day, signal), [list.day])
  const preview = useRecipeRequest(loadPreview, revision)
  const closeSheet = () => setSheet(undefined)

  function change(id: string, patch: Partial<ShoppingItem>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item))
  }

  const dirty = JSON.stringify(items) !== JSON.stringify(saved.items)
  const remaining = items.filter((item) => item.status === 'needed')
  const completed = items.filter((item) => item.status !== 'needed')
  const rowActions = {
    grouped,
    onPurchase: (item: ShoppingItem, checked: boolean) => {
      if (item.status === 'needed' || !checked) listHeading.current?.focus({ preventScroll: true })
      change(item.id, { status: checked ? 'purchased' : 'needed' })
    },
    onActions: (item: ShoppingItem) => setSheet({ kind: 'actions', item }),
  }

  function accept(next: ShoppingList) {
    setSaved(next)
    setItems(next.items)
    setRevision((value) => value + 1)
  }

  if (removed) return <LoadingState label="Loading shopping list…" />

  return (
    <section className="detail-panel editor">
      <header className="shopping-list-heading">
        <h2 ref={listHeading} tabIndex={-1}>{t('Shopping list for {day}', { day: list.day })}</h2>
        <button type="button" className="shopping-more" aria-haspopup="dialog" aria-label={t('Shopping list actions')}
          disabled={busy} onClick={() => setSheet({ kind: 'list-actions' })}>
          <span aria-hidden="true">⋯</span>
        </button>
      </header>
      <ActionError error={error} />
      {error?.status === 409 && <button className="button button--secondary" type="button" onClick={reload}>{t('Reload saved list')}</button>}
      {preview.state.status === 'error' && <ErrorState title="Could not check for menu changes" message={preview.state.error.message} retry={preview.retry} />}
      {preview.state.status === 'success' && preview.state.data && <ReconciliationPanel preview={preview.state.data}
        busy={busy || preview.refreshing} dirty={dirty} onApply={() => {
          if (preview.state.status !== 'success' || !preview.state.data) return
          const current = preview.state.data
          void run(async () => accept(await reconcileShopping(list.day, current)))
        }} />}
      <fieldset disabled={busy} className="editor-fields" aria-label={t('Shopping items')}>
        <div className="shopping-filters">
          <label className="shopping-filter">
            <input type="checkbox" checked={remainingOnly} onChange={(event) => setRemainingOnly(event.target.checked)} />
            {t('Show remaining only')}
          </label>
          <label className="shopping-filter">
            <input type="checkbox" checked={grouped} onChange={(event) => setGrouped(event.target.checked)} />
            {t('Group items')}
          </label>
        </div>
        {items.length === 0 && <p>{t('No items yet. Add an item to start the list.')}</p>}
        {items.length > 0 && remaining.length === 0 && <p>{t('No remaining items.')}</p>}
        <ShoppingRows items={remaining} {...rowActions} />
        {!remainingOnly && completed.length > 0 && (
          <details className="shopping-completed">
            <summary>{t('Completed ({count})', { count: completed.length })}</summary>
            <ShoppingRows items={completed} {...rowActions} />
          </details>
        )}
        <div className="editor-actions shopping-list-actions">
          <button type="button" className="button button--secondary" aria-haspopup="dialog"
            onClick={() => setSheet({ kind: 'add' })}>{t('Add item')}</button>
          <button type="button" className="button button--secondary" aria-haspopup="dialog" disabled={!items.length}
            onClick={() => setSheet({ kind: 'share' })}>{t('Share Shopping List')}</button>
          <button type="button" className="button" disabled={!dirty} onClick={() => {
            void run(async () => accept(await saveShopping(saved, items)))
          }}>{t(busy ? 'Saving…' : 'Save list')}</button>
        </div>
      </fieldset>
      {!dirty && saved.version !== list.version && <p role="status">{t('Shopping list saved.')}</p>}
      {sheet?.kind === 'actions' && <ShoppingItemActions item={sheet.item} onClose={closeSheet}
        onEdit={() => setSheet({ kind: 'edit', item: sheet.item })}
        onRemove={() => {
          setItems((current) => current.filter((item) => item.id !== sheet.item.id))
          closeSheet()
        }}
        onAvailability={() => {
          change(sheet.item.id, { status: sheet.item.status === 'available' ? 'needed' : 'available' })
          closeSheet()
        }} />}
      {(sheet?.kind === 'add' || sheet?.kind === 'edit') && <ShoppingItemForm
        item={sheet.kind === 'edit' ? sheet.item : undefined} onClose={closeSheet} onApply={(fields) => {
          if (sheet.kind === 'edit') change(sheet.item.id, fields)
          else {
            const item: ShoppingItem = { id: crypto.randomUUID(), status: 'needed', ...fields }
            setItems((current) => [...current, item])
          }
          closeSheet()
        }} />}
      {sheet?.kind === 'share' && <ShoppingShare day={list.day} items={items} onClose={closeSheet} />}
      {sheet?.kind === 'list-actions' && (
        <ShoppingSheet title={t('Shopping list actions')} onClose={closeSheet}>
          <div className="shopping-menu">
            <button type="button" className="button button--secondary" onClick={() => setSheet({ kind: 'delete' })}>
              {t('Delete shopping list')}
            </button>
            <button type="button" className="button button--secondary" onClick={closeSheet}>{t('Cancel')}</button>
          </div>
        </ShoppingSheet>
      )}
      {sheet?.kind === 'delete' && <DeleteShoppingDialog list={saved} onClose={closeSheet}
        onDeleted={() => { closeSheet(); setRemoved(true); onChanged() }}
        onReload={() => { closeSheet(); onChanged() }} />}
    </section>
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
      {state.status === 'success' && <ShoppingEditor key={state.data.version} list={state.data} reload={retry} onChanged={onChanged} />}
    </>
  )
}
