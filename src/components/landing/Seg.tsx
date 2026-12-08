import type { ReactNode } from 'react'

type SegProps = {
  label: string
  tone?: string
  className?: string
  children: ReactNode
}

/** Segmented radio control. */
export function Seg({ label, tone = 'bg-paper-2', className = '', children }: SegProps) {
  return (
    <fieldset
      aria-label={label}
      className={`m-0 inline-flex min-w-0 gap-1 rounded-input border-0 p-1 ${tone} ${className}`}
    >
      {children}
    </fieldset>
  )
}

type SegItemProps = {
  id: string
  name: string
  label: string
  checked?: boolean
  defaultChecked?: boolean
  onChange?: () => void
  value?: string
}

export function SegItem({ id, name, label, ...rest }: SegItemProps) {
  return (
    <>
      <input type="radio" id={id} name={name} className="peer sr-only" {...rest} />
      <label
        htmlFor={id}
        className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-[8px] px-4 text-base leading-none font-medium text-ink-2 transition-colors hover:bg-ink/5 peer-checked:bg-ink peer-checked:text-paper peer-checked:hover:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-2 sm:px-6"
      >
        {label}
      </label>
    </>
  )
}
