import { useRef } from 'react'
import type { ShoppingItem } from '../api/household'
import { useLanguage } from '../i18n'
import { shoppingUnit } from '../shopping-unit'
import { ShoppingSheet } from './ShoppingSheet'
export const shoppingStatuses = {
  needed: 'Needed', purchased: 'Purchased', available: 'Already available',
}

export function ShoppingRows({ items, grouped, onPurchase, onActions }: {
  items: ShoppingItem[]; grouped: boolean
  onPurchase: (item: ShoppingItem, checked: boolean) => void; onActions: (item: ShoppingItem) => void
}) {
  const { t, language } = useLanguage()
  const groups = new Map<string | null, ShoppingItem[]>()
  for (const item of items) {
    const group = grouped ? item.group?.trim() || null : null
    const existing = groups.get(group)
    if (existing) existing.push(item)
    else groups.set(group, [item])
  }
  return [...groups].map(([group, rows]) => (
    <div key={group ?? ''}>
      {grouped && <h3>{group ?? t('Ungrouped')}</h3>}
      <ul className="shopping-rows shopping-items">{rows.map((item) => (
        <li key={item.id} className="shopping-row">
          <label className="shopping-check">
            <input type="checkbox" aria-label={t('Purchased {name}', { name: item.name })} checked={item.status === 'purchased'}
              onChange={(event) => onPurchase(item, event.target.checked)} />
          </label>
          <div className="shopping-row__ingredient">
            <strong>{item.name}</strong>
            {item.status !== 'needed' && <span>{t(shoppingStatuses[item.status])}</span>}
            {!grouped && item.group && <span>{item.group}</span>}
          </div>
          <span className="shopping-row__amount">
            {[item.quantity ?? t('Amount not specified'), shoppingUnit(item.unit, language)].join(' ').trim()}
          </span>
          <button type="button" className="shopping-more" aria-haspopup="dialog"
            aria-label={t('More actions for {name}', { name: item.name })} onClick={() => onActions(item)}>
            <span aria-hidden="true">⋯</span>
          </button>
        </li>
      ))}</ul>
    </div>
  ))
}

export function ShoppingItemActions({ item, onClose, onEdit, onRemove, onAvailability }: {
  item: ShoppingItem; onClose: () => void; onEdit: () => void; onRemove: () => void; onAvailability: () => void
}) {
  const { t } = useLanguage()
  return (
    <ShoppingSheet title={item.name} onClose={onClose}>
      <div className="shopping-menu">
        <button className="button button--secondary" type="button" onClick={onAvailability}>
          {t(item.status === 'available' ? 'Mark as needed' : 'Mark as already available')}
        </button>
        <button className="button button--secondary" type="button" onClick={onEdit}>{t('Edit item')}</button>
        <button className="button button--secondary" type="button" onClick={onRemove}>{t('Remove item')}</button>
        <button className="button button--secondary" type="button" onClick={onClose}>{t('Cancel')}</button>
      </div>
    </ShoppingSheet>
  )
}

export function ShoppingItemForm({ item, onClose, onApply }: {
  item?: ShoppingItem; onClose: () => void
  onApply: (fields: Pick<ShoppingItem, 'name' | 'quantity' | 'unit' | 'group'>) => void
}) {
  const { t, language } = useLanguage()
  const nameInput = useRef<HTMLInputElement>(null)
  const quantityInput = useRef<HTMLInputElement>(null)
  const displayedUnit = shoppingUnit(item?.unit ?? '', language)
  return (
    <ShoppingSheet title={t(item ? 'Edit item' : 'Add item')} onClose={onClose}>
      <form className="shopping-item-form" onSubmit={(event) => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        const name = String(fields.get('name')).trim()
        if (!name) {
          nameInput.current?.setCustomValidity(t('Field required'))
          nameInput.current?.reportValidity()
          return
        }
        const quantity = fields.get('quantity') === '' ? null : Number(fields.get('quantity'))
        if (quantity !== null && (!Number.isFinite(quantity) || quantity <= 0)) {
          quantityInput.current?.setCustomValidity(t('Value must be greater than {value}.', { value: 0 }))
          quantityInput.current?.reportValidity()
          return
        }
        const enteredUnit = String(fields.get('unit')).trim()
        const unit = item && enteredUnit === displayedUnit.trim() ? item.unit : enteredUnit
        onApply({ name, quantity, unit, group: String(fields.get('group')).trim() || null })
      }}>
        <label>{t('Ingredient name')}<input ref={nameInput} name="name" required defaultValue={item?.name}
          onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
        <div className="shopping-item-form__amount">
          <label>{t('Quantity')}<input ref={quantityInput} name="quantity" type="number" step="any" min={0}
            defaultValue={item?.quantity ?? ''} placeholder={t('Unknown')}
            onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
          <label>{t('Unit')}<input name="unit" defaultValue={displayedUnit} /></label>
        </div>
        <label>{t('Ingredient group')}<input name="group" defaultValue={item?.group ?? ''} /></label>
        <div className="editor-actions">
          <button className="button" type="submit">{t(item ? 'Done editing' : 'Add item')}</button>
          <button className="button button--secondary" type="button" onClick={onClose}>{t('Cancel')}</button>
        </div>
      </form>
    </ShoppingSheet>
  )
}
