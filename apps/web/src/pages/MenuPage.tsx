import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { changeServings, createMenu, deleteMenu, getMenu, getMenuDays, replaceDish } from '../api/household'
import type { Menu } from '../api/household'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { DayPicker, useSelectedDay } from '../components/DayPicker'
import { ActionError, ErrorState, LoadingState } from '../components/RequestState'

function MenuBuilder({ day, onChanged }: { day: string; onChanged: () => void }) {
  const [slots, setSlots] = useState([{ dish_type: '', servings: '2' }])
  const { busy, error, run } = useAction()
  return (
    <form className="detail-panel editor" onSubmit={(event) => { event.preventDefault(); void run(async () => {
      await createMenu(day, slots.map(({ dish_type, servings }) => ({ dish_type: dish_type.trim() || null, servings: Number(servings) })))
      onChanged()
    }) }}>
      <h2>Generate a menu</h2>
      <p>Add one slot per dish. Leave the dish type blank to allow any recipe. A named type must match a recipe’s Dish type.</p>
      <ActionError error={error} />
      {error?.status === 409 && <button className="button button--secondary" type="button" onClick={onChanged}>Check for saved menu</button>}
      <fieldset disabled={busy} className="editor-fields">
        {slots.map((slot, index) => (
          <div className="editor-row" key={index}>
            <label>Dish type {index + 1}<input value={slot.dish_type} placeholder="Any dish type"
              onChange={(event) => setSlots(slots.map((item, position) => position === index ? { ...item, dish_type: event.target.value } : item))} /></label>
            <label>Servings {index + 1}<input type="number" min={1} max={10000} required value={slot.servings}
              onChange={(event) => setSlots(slots.map((item, position) => position === index ? { ...item, servings: event.target.value } : item))} /></label>
            <button type="button" className="button button--secondary" disabled={slots.length === 1}
              onClick={() => setSlots(slots.filter((_, position) => position !== index))}>Remove slot {index + 1}</button>
          </div>
        ))}
        <div className="editor-actions">
          <button type="button" className="button button--secondary" disabled={slots.length >= 20}
            onClick={() => setSlots([...slots, { dish_type: '', servings: '2' }])}>Add a dish slot</button>
          <button type="submit" className="button">{busy ? 'Generating…' : 'Generate menu'}</button>
        </div>
      </fieldset>
    </form>
  )
}

function SavedMenu({ menu, onChanged }: { menu: Menu; onChanged: () => void }) {
  const { busy, error, run } = useAction()
  const [confirm, setConfirm] = useState(false)
  const save = (action: () => Promise<unknown>) => { void run(async () => { await action(); onChanged() }) }
  return (
    <section className="detail-panel editor">
      <h2>Menu for {menu.day}</h2>
      <ActionError error={error} />
      {error?.status === 409 && <button className="button button--secondary" type="button" onClick={onChanged}>Reload menu</button>}
      <ul className="menu-dishes">
        {menu.dishes.map((dish, index) => (
          <li key={index}>
            <h3>{dish.title}</h3>
            <p>{dish.dish_type ?? 'Any dish type'}</p>
            <form className="editor-row" onSubmit={(event) => {
              event.preventDefault()
              const servings = Number(new FormData(event.currentTarget).get('servings'))
              save(() => changeServings(menu, index, servings))
            }}>
              <label>Servings for {dish.title}<input name="servings" type="number" min={1} max={10000} required defaultValue={dish.servings} disabled={busy} /></label>
              <button type="submit" className="button button--secondary" disabled={busy}>Save servings</button>
              <button type="button" className="button button--secondary" disabled={busy}
                aria-label={`Replace ${dish.title}`} onClick={() => save(() => replaceDish(menu, index))}>Replace dish</button>
            </form>
          </li>
        ))}
      </ul>
      <div className="editor-actions">
        <Link className="button" to={`/shopping?day=${menu.day}`}>Shopping list</Link>
        <button type="button" className="button button--secondary" disabled={busy} onClick={() => setConfirm(!confirm)}>{confirm ? 'Keep menu' : 'Delete menu'}</button>
        {confirm && <button type="button" className="button" disabled={busy} onClick={() => save(() => deleteMenu(menu))}>Confirm delete menu</button>}
      </div>
    </section>
  )
}

export function MenuPage() {
  const { day, setDay } = useSelectedDay()
  const [version, setVersion] = useState(0)
  const onChanged = () => setVersion((previous) => previous + 1)
  const load = useCallback((signal: AbortSignal) => getMenu(day, signal), [day])
  const { state, retry } = useRecipeRequest(load, version)
  return (
    <>
      <h1>Daily menus</h1>
      <DayPicker day={day} setDay={setDay} loadDates={getMenuDays} version={version} />
      {state.status === 'loading' && <LoadingState label="Loading menu…" />}
      {state.status === 'error' && (state.error.status === 404 ? <MenuBuilder key={day} day={day} onChanged={onChanged} />
        : <ErrorState title="Could not load the menu" message={state.error.message} retry={retry} />)}
      {state.status === 'success' && <SavedMenu key={state.data.version} menu={state.data} onChanged={onChanged} />}
    </>
  )
}
