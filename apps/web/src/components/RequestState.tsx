import { Link, useLocation } from 'react-router'

export function LoadingState({ label }: { label: string }) {
  return <p className="request-state" role="status">{label}</p>
}

export function ErrorState({ title, message, retry }: {
  title: string
  message: string
  retry: () => void
}) {
  return (
    <div className="request-state">
      <div role="alert">
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
      <button className="button" type="button" onClick={retry}>Try again</button>
    </div>
  )
}

export function NotFound({ recipe = false }: { recipe?: boolean }) {
  const { search } = useLocation()
  return (
    <section className="request-state">
      <h1>{recipe ? 'Recipe not found' : 'Page not found'}</h1>
      <p>{recipe ? 'This recipe is unavailable in the library.' : 'This address does not match a page.'}</p>
      <Link className="button" to={{ pathname: '/', search }}>Back to library</Link>
    </section>
  )
}
