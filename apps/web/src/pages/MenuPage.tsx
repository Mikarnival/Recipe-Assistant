import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { changeMenuServings, changeServings, createMenu, deleteMenu, generateShopping, getMenu, getMenuDays, getMenuIngredients, regenerateMenu, replaceDish } from '../api/household'
import type { Menu } from '../api/household'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { DayPicker, useSelectedDay } from '../components/DayPicker'
import { ActionError, ErrorState, LoadingState } from '../components/RequestState'
import { IngredientAmounts } from '../components/IngredientAmounts'
import { RecipeApiError } from '../api/recipes'
import { classification, roles, useLanguage } from '../i18n'

type MenuRoleChoice = '' | (typeof roles)[number] | 'custom'
type MenuSlotDraft = { role: MenuRoleChoice; customRole: string; servings: string }

const emptySlot: MenuSlotDraft = { role: '', customRole: '', servings: '2' }

function MenuBuilder({ day, menu, onChanged, cancel }: {
  day: string; menu?: Menu; onChanged: () => void; cancel?: () => void
}) {
  const [slots, setSlots] = useState<MenuSlotDraft[]>(() => menu?.dishes.map((dish) => {
    const preset = roles.find((role) => role === dish.dish_type)
    return {
      role: preset ?? (dish.dish_type ? 'custom' : ''),
      customRole: preset ? '' : dish.dish_type ?? '',
      servings: String(dish.servings),
    }
  }) ?? [emptySlot])
  const { busy, error, run } = useAction()
  const { t } = useLanguage()

  function updateSlot(index: number, patch: Partial<MenuSlotDraft>) {
    setSlots((current) => current.map((slot, position) => position === index ? { ...slot, ...patch } : slot))
  }

  return (
    <form className="detail-panel editor" onSubmit={(event) => { event.preventDefault(); void run(async () => {
      const rules = slots.map(({ role, customRole, servings }) => ({
        dish_type: (role === 'custom' ? customRole.trim() : role) || null, servings: Number(servings),
      }))
      if (menu) await regenerateMenu(menu, rules)
      else await createMenu(day, rules)
      onChanged()
    }) }}>
      <h2>{t(menu ? 'Edit menu rules' : 'Generate a menu')}</h2>
      <p>{t('Add one slot per dish. Choose Any menu role to allow any recipe.')}</p>
      <ActionError error={error} />
      {error?.status === 409 && <button className="button button--secondary" type="button" onClick={onChanged}>{t('Check for saved menu')}</button>}
      <fieldset disabled={busy} className="editor-fields">
        {slots.map((slot, index) => (
          <div className="editor-row" key={index}>
            <label>{t('Menu role {count}', { count: index + 1 })}
              <select value={slot.role} onChange={(event) => updateSlot(index, { role: event.target.value as MenuRoleChoice })}>
                <option value="">{t('Any menu role')}</option>
                {roles.map((role) => <option key={role} value={role}>{t(role)}</option>)}
                <option value="custom">{t('Custom menu role')}</option>
              </select>
            </label>
            <label>{t('Servings {count}', { count: index + 1 })}<input type="number" min={1} max={10000} required value={slot.servings}
              onChange={(event) => updateSlot(index, { servings: event.target.value })} /></label>
            <button type="button" className="button button--secondary" disabled={slots.length === 1}
              onClick={() => setSlots(slots.filter((_, position) => position !== index))}>{t('Remove slot {count}', { count: index + 1 })}</button>
            {slot.role === 'custom' && (
              <label className="menu-slot-custom">{t('Custom menu role {count}', { count: index + 1 })}
                <input required pattern=".*\S.*" value={slot.customRole}
                  onChange={(event) => updateSlot(index, { customRole: event.target.value })} />
              </label>
            )}
          </div>
        ))}
        <div className="editor-actions">
          <button type="button" className="button button--secondary" disabled={slots.length >= 20}
            onClick={() => setSlots([...slots, emptySlot])}>{t('Add a dish slot')}</button>
          <button type="submit" className="button">{t(busy ? 'Generating…' : menu ? 'Regenerate menu' : 'Generate menu')}</button>
          {cancel && <button type="button" className="button button--secondary" onClick={cancel}>{t('Cancel')}</button>}
        </div>
      </fieldset>
    </form>
  )
}

function SavedMenu({ menu, onChanged }: { menu: Menu; onChanged: () => void }) {
  const { busy, error, run } = useAction()
  const [confirm, setConfirm] = useState(false)
  const [regenerate, setRegenerate] = useState(false)
  const navigate = useNavigate()
  const { t } = useLanguage()
  const loadIngredients = useCallback((signal: AbortSignal) => getMenuIngredients(menu.day, signal), [menu.day])
  const ingredients = useRecipeRequest(loadIngredients)
  const save = (action: () => Promise<unknown>) => { void run(async () => { await action(); onChanged() }) }
  return (
    <section className="detail-panel editor">
      <h2>{t('Menu for {day}', { day: menu.day })}</h2>
      <ActionError error={error} />
      {error?.status === 409 && <button className="button button--secondary" type="button" onClick={onChanged}>{t('Reload menu')}</button>}
      <form className="editor-row" onSubmit={(event) => {
        event.preventDefault()
        const servings = Number(new FormData(event.currentTarget).get('servings'))
        save(() => changeMenuServings(menu, servings))
      }}>
        <label>{t('Menu servings')}<input name="servings" type="number" min={1} max={10000} required
          defaultValue={menu.dishes.every((dish) => dish.servings === menu.dishes[0]?.servings) ? menu.dishes[0]?.servings : undefined} disabled={busy} /></label>
        <button type="submit" className="button button--secondary" disabled={busy}>{t('Apply to all dishes')}</button>
      </form>
      <ul className="menu-dishes">
        {menu.dishes.map((dish, index) => (
          <li key={index}>
            <h3>{dish.title}</h3>
            <p>{dish.dish_type ? classification(dish.dish_type, t) : t('Any menu role')}</p>
            <form className="editor-row" onSubmit={(event) => {
              event.preventDefault()
              const servings = Number(new FormData(event.currentTarget).get('servings'))
              save(() => changeServings(menu, index, servings))
            }}>
              <label>{t('Servings for {title}', { title: dish.title })}<input name="servings" type="number" min={1} max={10000} required defaultValue={dish.servings} disabled={busy} /></label>
              <button type="submit" className="button button--secondary" disabled={busy}>{t('Save servings')}</button>
              <button type="button" className="button button--secondary" disabled={busy}
                aria-label={t('Replace {title}', { title: dish.title })} onClick={() => save(() => replaceDish(menu, index))}>{t('Replace dish')}</button>
            </form>
            {ingredients.state.status === 'success' && <details>
              <summary>{t('Ingredient amounts')}</summary>
              <IngredientAmounts amounts={ingredients.state.data.dishes[index] ?? []} />
            </details>}
          </li>
        ))}
      </ul>
      <section className="detail-panel requirement-panel">
        <h3>{t('Ingredient requirements')}</h3>
        <p>{t('Calculated from the saved menu and servings.')}</p>
        {ingredients.state.status === 'loading' && <LoadingState label="Loading ingredient requirements…" />}
        {ingredients.state.status === 'error' && <ErrorState title="Could not calculate ingredients" message={ingredients.state.error.message} retry={ingredients.retry} />}
        {ingredients.state.status === 'success' && <IngredientAmounts amounts={ingredients.state.data.requirements} />}
        <div className="editor-actions">
          <button type="button" className="button" disabled={busy} onClick={() => { void run(async () => {
            try { await generateShopping(menu.day) } catch (failure) {
              if (!(failure instanceof RecipeApiError && failure.status === 409)) throw failure
            }
            navigate(`/shopping?day=${menu.day}`)
          }) }}>{t('Generate Shopping List')}</button>
          <Link className="button button--secondary" to={`/shopping?day=${menu.day}`}>{t('Shopping list')}</Link>
        </div>
      </section>
      <div className="editor-actions">
        {!regenerate && <button type="button" className="button button--secondary" disabled={busy} onClick={() => setRegenerate(true)}>{t('Edit menu rules')}</button>}
        <button type="button" className="button button--secondary" disabled={busy} onClick={() => setConfirm(!confirm)}>{t(confirm ? 'Keep menu' : 'Delete menu')}</button>
        {confirm && <button type="button" className="button" disabled={busy} onClick={() => save(() => deleteMenu(menu))}>{t('Confirm delete menu')}</button>}
      </div>
      {regenerate && <MenuBuilder day={menu.day} menu={menu} onChanged={onChanged} cancel={() => setRegenerate(false)} />}
    </section>
  )
}

export function MenuPage() {
  const { t } = useLanguage()
  const { day, setDay } = useSelectedDay()
  const [version, setVersion] = useState(0)
  const onChanged = () => setVersion((previous) => previous + 1)
  const load = useCallback((signal: AbortSignal) => getMenu(day, signal), [day])
  const { state, retry } = useRecipeRequest(load, version)
  return (
    <>
      <h1>{t('Daily menus')}</h1>
      <DayPicker day={day} setDay={setDay} loadDates={getMenuDays} version={version} />
      {state.status === 'loading' && <LoadingState label="Loading menu…" />}
      {state.status === 'error' && (state.error.status === 404 ? <MenuBuilder key={day} day={day} onChanged={onChanged} />
        : <ErrorState title="Could not load the menu" message={state.error.message} retry={retry} />)}
      {state.status === 'success' && <SavedMenu key={state.data.version} menu={state.data} onChanged={onChanged} />}
    </>
  )
}
