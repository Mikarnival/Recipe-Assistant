import { useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export function ShoppingSheet({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => { dialog.close() }
  }, [])
  return (
    <dialog ref={ref} className="shopping-sheet editor" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}
