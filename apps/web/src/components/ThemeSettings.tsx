import { useId, useRef } from 'react'
import { useLanguage } from '../i18n'
import { themeIds, themes, useTheme } from '../themes'

export function ThemeSettings() {
  const { t } = useLanguage()
  const { theme, setTheme } = useTheme()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  return (
    <>
      <button className="settings-toggle button button--secondary" type="button" aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}>{t('Settings')}</button>
      <dialog className="theme-settings" ref={dialog} aria-labelledby={titleId}>
        <div className="theme-settings__content">
          <h2 id={titleId}>{t('Settings')}</h2>
          <fieldset className="theme-options">
            <legend>{t('Appearance')}</legend>
            {themeIds.map((id) => (
              <label className="theme-option" key={id}>
                <input type="radio" name="theme" checked={id === theme} onChange={() => setTheme(id)}
                  aria-label={t(themes[id].label)} aria-describedby={`${titleId}-${id}`} />
                <span className="theme-option__swatch" data-preview-theme={id} aria-hidden="true">
                  <span /><span /><span />
                </span>
                <span className="theme-option__text">
                  <strong>{t(themes[id].label)}</strong>
                  <small id={`${titleId}-${id}`}>{t(themes[id].description)}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <button type="button" className="button" onClick={() => dialog.current?.close()}>{t('Close')}</button>
        </div>
      </dialog>
    </>
  )
}
