import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useLanguage } from '../i18n'

export function PwaStatus({ online, saving }: { online: boolean; saving: boolean }) {
  const { t } = useLanguage()
  const { needRefresh: [needsRefresh], updateServiceWorker } = useRegisterSW({ immediate: true })
  const [updating, setUpdating] = useState(false)
  const [updateFailed, setUpdateFailed] = useState(false)

  async function applyUpdate() {
    setUpdating(true)
    setUpdateFailed(false)
    try {
      await updateServiceWorker()
    } catch {
      setUpdating(false)
      setUpdateFailed(true)
    }
  }

  return (
    <>
      {!online && (
        <p className="pwa-notice" role="status">
          {t('You’re offline. Recipe data requires a connection. Favorite changes are unavailable.')}
        </p>
      )}
      {needsRefresh && (
        <section className="pwa-notice pwa-notice--update" aria-label={t('App update')}>
          <div>
            <p role="status">
              {t(saving ? 'An update is ready after the current action finishes.' : 'An update is ready to install.')}
            </p>
            {updateFailed && <p role="alert">{t('Could not apply the update. Please try again.')}</p>}
          </div>
          <button className="button" type="button" disabled={saving || updating} onClick={() => { void applyUpdate() }}>
            {t(updating ? 'Updating…' : 'Update app')}
          </button>
        </section>
      )}
    </>
  )
}
