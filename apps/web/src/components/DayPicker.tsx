import { useSearchParams } from 'react-router'
import { useRecipeRequest } from '../api/use-recipe-request'
import { useLanguage } from '../i18n'

export function useSelectedDay() {
  const [params, setParams] = useSearchParams()
  const now = new Date()
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-')
  const selected = params.get('day') ?? ''
  const day = /^\d{4}-\d{2}-\d{2}$/.test(selected) ? selected : today
  return { day, setDay: (value: string) => { if (value) setParams({ day: value }) } }
}

export function DayPicker({ day, setDay, loadDates, version }: {
  day: string
  setDay: (day: string) => void
  loadDates: (signal: AbortSignal) => Promise<string[]>
  version: number
}) {
  const { state } = useRecipeRequest(loadDates, version)
  const { t } = useLanguage()
  return (
    <div className="editor detail-panel">
      <div className="editor-grid">
        <label>{t('Date')}<input type="date" value={day} onChange={(event) => setDay(event.target.value)} /></label>
        <label>{t('Saved dates')}
          <select value={state.status === 'success' && state.data.includes(day) ? day : ''}
            onChange={(event) => setDay(event.target.value)}>
            <option value="">{t(state.status === 'error' ? 'Saved dates unavailable' : 'Choose a saved date')}</option>
            {state.status === 'success' && state.data.map((date) => <option key={date}>{date}</option>)}
          </select>
        </label>
      </div>
    </div>
  )
}
