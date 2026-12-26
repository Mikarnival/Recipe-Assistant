import { useLanguage } from '../i18n'
import type { RecipeAmount } from '../types/recipe'

export function IngredientAmounts({ amounts }: { amounts: RecipeAmount[] }) {
  const { t } = useLanguage()
  if (!amounts.length) return <p>{t('No ingredients listed.')}</p>
  return (
    <ul className="ingredient-list">
      {amounts.map(({ name, quantity, unit }, index) => (
        <li key={index}><span>{name}</span><span>{quantity === null ? t('Amount not specified') : quantity} {unit}</span></li>
      ))}
    </ul>
  )
}
