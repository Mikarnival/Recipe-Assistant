import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n'
import { exportShoppingPng } from './shopping-png'

type ExportOptions = Omit<Parameters<typeof exportShoppingPng>[0], 'signal'>

export function ShoppingImageExport({ day, title, heading, language, rows }: ExportOptions) {
  const { t } = useLanguage()
  const [files, setFiles] = useState<File[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [page, setPage] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    void exportShoppingPng({ day, title, heading, language, rows, signal: request.signal }).then(
      (result) => { if (!request.signal.aborted) setFiles(result) },
      () => { if (!request.signal.aborted) setFailed(true) },
    )
    return () => request.abort()
  }, [day, title, heading, language, rows, attempt])

  if (failed) return (
    <div>
      <p role="alert">{t('Could not generate the PNG. Try again or switch to Text.')}</p>
      <button className="button button--secondary" type="button" onClick={() => {
        setFailed(false)
        setAttempt((value) => value + 1)
      }}>{t('Try again')}</button>
    </div>
  )
  if (!files) return <p role="status">{t('Preparing PNG preview…')}</p>

  return (
    <div className="shopping-export">
      {files.length > 1 && <>
        <p className="shopping-note">{t('This list spans multiple images. Share or save each page to send the full list.')}</p>
        <label>{t('Image page')}
          <select value={page} onChange={(event) => setPage(Number(event.target.value))}>
            {files.map((file, index) => (
              <option key={file.name} value={index}>{t('Page {page} of {total}', { page: index + 1, total: files.length })}</option>
            ))}
          </select>
        </label>
      </>}
      <ImagePage key={files[page].name} file={files[page]} page={page + 1} total={files.length} />
    </div>
  )
}

function ImagePage({ file, page, total }: { file: File; page: number; total: number }) {
  const { t } = useLanguage()
  const [url, setUrl] = useState('')
  const [feedback, setFeedback] = useState('')
  const [pending, setPending] = useState(false)
  const payload = { files: [file] }
  const canShare = typeof navigator.share === 'function' && navigator.canShare?.(payload) === true

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  async function shareImage() {
    setPending(true)
    setFeedback('')
    try {
      await navigator.share(payload)
    } catch (error) {
      setFeedback(error instanceof DOMException && error.name === 'AbortError'
        ? 'No image share completed. Try again or save the PNG.'
        : 'System sharing could not open for this image. You can save the PNG and attach it in your messaging app.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <div className="editor-actions">
        <button className="button" type="button" disabled={!canShare || pending}
          onClick={() => { void shareImage() }}>{t('Share PNG')}</button>
        {url && <a className="button button--secondary" href={url} download={file.name}>{t('Download PNG')}</a>}
        {url && <a className="button button--secondary" target="_blank" rel="noopener noreferrer" href={url}>{t('Open image')}</a>}
      </div>
      {!canShare && <p className="shopping-note">{t('System file sharing is unavailable here. You can download or save the PNG.')}</p>}
      {feedback && <p role="status">{t(feedback)}</p>}
      {url && <div className="shopping-export__preview">
        <img src={url} alt={t('Shopping list PNG, page {page} of {total}', { page, total })} />
      </div>}
      <p className="shopping-note">{t('To save manually, touch and hold the image and use your browser’s save option. Then attach it from WeChat or another messaging app.')}</p>
    </>
  )
}
