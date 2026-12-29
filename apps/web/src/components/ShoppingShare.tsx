import { useRef, useState } from 'react'
import type { ShoppingItem } from '../api/household'
import { useLanguage } from '../i18n'
import { shoppingUnit } from '../shopping-unit'
import { ShoppingImageExport } from './ShoppingImageExport'
import { shoppingStatuses } from './ShoppingItems'
import { ShoppingSheet } from './ShoppingSheet'

export function ShoppingShare({ day, items, onClose }: {
  day: string; items: ShoppingItem[]; onClose: () => void
}) {
  const { t, language } = useLanguage()
  const remaining = items.filter((item) => item.status === 'needed')
  const [scope, setScope] = useState(remaining.length ? 'remaining' : 'all')
  const [format, setFormat] = useState('text')
  const [feedback, setFeedback] = useState('')
  const [pending, setPending] = useState(false)
  const preview = useRef<HTMLTextAreaElement>(null)
  const onlyRemaining = scope === 'remaining'
  const title = t(onlyRemaining ? 'Remaining shopping items for {day}' : 'Shopping list for {day}', { day })
  const rows = (onlyRemaining ? remaining : items).map((item) => {
    const amount = [item.quantity ?? t('amount not specified'), shoppingUnit(item.unit, language)].join(' ').trim()
    return { name: item.name.trim(), detail: amount + (onlyRemaining ? '' : ` (${t(shoppingStatuses[item.status])})`) }
  })
  const text = [title, ...rows.map(({ name, detail }) => `- ${name} — ${detail}`)].join('\n')
  const payload = { text }
  const canShare = typeof navigator.share === 'function' && (navigator.canShare?.(payload) ?? true)

  async function share() {
    setFeedback('')
    setPending(true)
    try {
      await navigator.share(payload)
    } catch (error) {
      setFeedback((error instanceof DOMException || error instanceof Error) && error.name === 'AbortError'
        ? 'No share completed. Try again or copy the text.'
        : 'System sharing could not open. Copy the text to share it.')
    } finally {
      setPending(false)
    }
  }

  async function copy() {
    setFeedback('')
    setPending(true)
    try {
      await navigator.clipboard.writeText(text)
      setFeedback('Shopping list copied.')
    } catch {
      preview.current?.focus()
      preview.current?.select()
      setFeedback('Clipboard access is unavailable. Select and copy the preview manually.')
    } finally {
      setPending(false)
    }
  }

  return (
    <ShoppingSheet title={t('Share Shopping List')} onClose={onClose}>
      <label>{t('Include in share')}
        <select value={scope} disabled={pending} onChange={(event) => { setScope(event.target.value); setFeedback('') }}>
          <option value="remaining" disabled={!remaining.length}>{t('Remaining items')}</option>
          <option value="all">{t('All items')}</option>
        </select>
      </label>
      <label>{t('Format')}
        <select value={format} disabled={pending} onChange={(event) => { setFormat(event.target.value); setFeedback('') }}>
          <option value="text">{t('Text')}</option>
          <option value="png">{t('PNG image')}</option>
        </select>
      </label>
      {format === 'text' ? <>
        <label>{t('Shopping list text')}<textarea ref={preview} readOnly rows={5} value={text} /></label>
        <div className="editor-actions">
          <button className="button" type="button" disabled={pending} onClick={() => { void copy() }}>{t('Copy text')}</button>
          <button className="button button--secondary" type="button" disabled={!canShare || pending}
            onClick={() => { void share() }}>{t('System share')}</button>
        </div>
        {feedback && <p role="status">{t(feedback)}</p>}
        <p className="shopping-note">{t('To share manually, copy the text, open WeChat or another messaging app, and paste it into a chat.')}</p>
        {!canShare && <p className="shopping-note">{t('System sharing is unavailable here. You can still copy the text.')}</p>}
      </> : <ShoppingImageExport key={`${scope}-${language}`} day={day} language={language} rows={rows}
        title={t('Shopping list')} heading={t(onlyRemaining ? 'Remaining items' : 'All items')} />}
      <button className="button button--secondary" type="button" onClick={onClose}>{t('Close')}</button>
    </ShoppingSheet>
  )
}
