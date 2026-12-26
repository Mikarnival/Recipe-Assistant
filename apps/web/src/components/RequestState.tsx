import { Link, useLocation } from 'react-router'
import type { RecipeApiError } from '../api/recipes'
import { useLanguage } from '../i18n'

export function ActionError({ error }: { error?: RecipeApiError }) {
  const { error: translateError, issue: translateIssue } = useLanguage()
  if (!error) return null
  return (
    <div className="library-feedback" role="alert">
      <p>{translateError(error.message)}</p>
      {error.issues.length > 0 && <ul>{error.issues.map((issue, index) => <li key={index}>{translateIssue(issue)}</li>)}</ul>}
    </div>
  )
}

export function LoadingState({ label }: { label: string }) {
  const { t } = useLanguage()
  return <p className="request-state" role="status">{t(label)}</p>
}

export function ErrorState({ title, message, retry }: {
  title: string
  message: string
  retry: () => void
}) {
  const { t, error } = useLanguage()
  return (
    <div className="request-state">
      <div role="alert">
        <h2>{t(title)}</h2>
        <p>{error(message)}</p>
      </div>
      <button className="button" type="button" onClick={retry}>{t('Try again')}</button>
    </div>
  )
}

export function NotFound({ recipe = false }: { recipe?: boolean }) {
  const { search } = useLocation()
  const { t } = useLanguage()
  return (
    <section className="request-state">
      <h1>{t(recipe ? 'Recipe not found' : 'Page not found')}</h1>
      <p>{t(recipe ? 'This recipe is unavailable in the library.' : 'This address does not match a page.')}</p>
      <Link className="button" to={{ pathname: '/', search }}>{t('Back to library')}</Link>
    </section>
  )
}
