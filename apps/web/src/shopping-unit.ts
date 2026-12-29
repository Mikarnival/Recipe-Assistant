const chineseUnits: Readonly<Record<string, string>> = {
  piece: '个', pieces: '个', pc: '个', pcs: '个',
  g: '克', gram: '克', grams: '克',
  kg: '千克', kilogram: '千克', kilograms: '千克',
  mg: '毫克', milligram: '毫克', milligrams: '毫克',
  ml: '毫升', milliliter: '毫升', milliliters: '毫升', millilitre: '毫升', millilitres: '毫升',
  l: '升', liter: '升', liters: '升', litre: '升', litres: '升',
  clove: '瓣', cloves: '瓣',
  tsp: '茶匙', teaspoon: '茶匙', teaspoons: '茶匙',
  tbsp: '汤匙', tablespoon: '汤匙', tablespoons: '汤匙',
}

export function shoppingUnit(unit: string, language: 'en' | 'zh'): string {
  if (language === 'en') return unit
  const key = unit.trim().toLowerCase()
  return Object.hasOwn(chineseUnits, key) ? chineseUnits[key] : unit
}
