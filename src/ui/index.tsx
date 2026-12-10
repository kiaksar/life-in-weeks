import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import styles from './primitives.module.css'

export { applyTheme, setTheme, themeBootstrapScript, THEME_STORAGE_KEY } from './theme'
export type { ThemePreference } from './theme'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }
export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={[styles.button, variant !== 'primary' && styles[variant], className].filter(Boolean).join(' ')} {...props} />
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode; error?: ReactNode }
export function Input({ label, hint, error, id, className = '', 'aria-describedby': describedBy, ...props }: InputProps) {
  const generated = useId()
  const inputId = id ?? generated
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  return <div className={styles.field}>
    <label className={styles.label} htmlFor={inputId}>{label}</label>
    <input {...props} id={inputId} className={`${styles.input} ${className}`} aria-invalid={error ? true : props['aria-invalid']} aria-describedby={[describedBy, hintId, errorId].filter(Boolean).join(' ') || undefined} />
    {hint && <span className={styles.hint} id={hintId}>{hint}</span>}
    {error && <span className={styles.error} id={errorId}>{error}</span>}
  </div>
}

type OverlayProps = { open: boolean; onClose: () => void; title: string; closeLabel: string; children: ReactNode }
function Overlay({ open, onClose, title, closeLabel, children, drawer = false }: OverlayProps & { drawer?: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      trigger?.focus()
    }
  }, [open])
  if (typeof document === 'undefined') return null
  return createPortal(<dialog ref={dialogRef} className={`${styles.dialog} ${drawer ? styles.drawer : ''}`} aria-labelledby={titleId}
    onCancel={(event) => {
      event.preventDefault()
      // A child dialog can be portaled outside its parent and still bubble in React.
      event.stopPropagation()
      closeRef.current()
    }}>
    <div className={styles.dialogHeader}><h2 id={titleId}>{title}</h2><Button variant="ghost" onClick={onClose} aria-label={closeLabel}>×</Button></div>
    <div className={styles.dialogBody}>{children}</div>
  </dialog>, document.body)
}
export function Modal(props: OverlayProps) { return <Overlay {...props} /> }
export function Drawer(props: OverlayProps) { return <Overlay {...props} drawer /> }

/** The child should be a focusable element with its own accessible name. */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return <span className={styles.tooltip}>{children}<span className={styles.tooltipText} aria-hidden="true">{text}</span></span>
}
