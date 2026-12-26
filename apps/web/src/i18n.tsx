import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { zh } from './zh'

type Language = 'en' | 'zh'
type Values = Record<string, string | number>
const storageKey = 'recipe-assistant-language'
const translation = (message: string) => Object.hasOwn(zh, message) ? zh[message] : undefined
const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void }>({
  language: 'en', setLanguage: () => {},
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem(storageKey) === 'zh' ? 'zh' : 'en' } catch { return 'en' }
  })
  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
    try { localStorage.setItem(storageKey, language) } catch { /* Storage can be disabled. */ }
  }, [language])
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  function t(message: string, values: Values = {}) {
    const text = context.language === 'zh' ? translation(message) ?? message : message
    return text.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token))
  }
  function error(message: string) {
    if (context.language === 'en' || translation(message)) return t(message)
    const patterns: [RegExp, string][] = [
      [/^Could not update favorites for “(.+)”\. Check the list and try again\.$/, 'Could not update favorites for {value}.'],
      [/^The recipe server returned HTTP (\d+)\.$/, 'Server returned HTTP {value}.'],
      [/^Insufficient distinct recipes for “(.+)”\./, 'Not enough recipes for {value}.'],
      [/^Input should be greater than or equal to (.+)$/, 'Value must be at least {value}.'],
      [/^Input should be greater than (.+)$/, 'Value must be greater than {value}.'],
      [/^Input should be less than or equal to (.+)$/, 'Value must be at most {value}.'],
      [/^String should have at least (\d+) character/, 'Enter at least {value} characters.'],
      [/^List should have at least (\d+) item/, 'Provide at least {value} items.'],
    ]
    for (const [pattern, key] of patterns) {
      const match = pattern.exec(message)
      if (match) return t(key, { value: translation(match[1]) ?? match[1] })
    }
    return translation(message.replace(/^Value error, /, '')) ?? t('Check the input and try again.')
  }
  function issue(value: string) {
    if (context.language === 'en') return value
    const [field, ...messages] = value.split(' · ')
    return messages.length ? `${field.split(' › ').map((part) => t(part)).join(' › ')} · ${error(messages.join(' · '))}` : error(value)
  }
  return { ...context, t, error, issue }
}

export const cuisines = ['Chinese', 'German', 'Indian', 'Italian', 'Japanese', 'Mexican'] as const
export const roles = ['Main protein dish', 'Vegetable side dish', 'Starch side dish', 'Soup', 'Dessert'] as const

// Only known built-in values are translated. Recipe names, tags and free-form labels are user content.
export function classification(value: string, t: (message: string) => string) {
  return [...cuisines, ...roles].some((preset) => preset === value) ? t(value) : value
}

export function validationField(target: EventTarget) {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
    ? target : undefined
}

export function localizeValidation(field: NonNullable<ReturnType<typeof validationField>>, t: ReturnType<typeof useLanguage>['t']) {
  const { valueMissing, rangeUnderflow, rangeOverflow, badInput, stepMismatch } = field.validity
  const number = field instanceof HTMLInputElement ? field : undefined
  const message = valueMissing ? t('Field required')
    : rangeUnderflow && number ? t('Value must be at least {value}.', { value: number.min })
    : rangeOverflow && number ? t('Value must be at most {value}.', { value: number.max })
    : badInput || stepMismatch ? t('Input should be a valid number') : t('Check the input and try again.')
  field.setCustomValidity(message)
  field.dataset.localizedValidation = 'true'
}

export function clearLocalizedValidation(target: EventTarget) {
  const field = validationField(target)
  if (field?.dataset.localizedValidation) {
    field.setCustomValidity('')
    delete field.dataset.localizedValidation
  }
}
