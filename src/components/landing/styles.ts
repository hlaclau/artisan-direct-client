// Shared Tailwind class strings for the landing page

export const container = 'mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-12'

export const section = 'py-[72px] sm:py-[88px] lg:py-[120px]'

export const h2 = 'max-w-[22ch] text-[clamp(2rem,2.5vw+1rem,3.5rem)] leading-[1.05] text-balance'

export const lead = 'max-w-[52ch] text-[clamp(1.125rem,0.35vw+1rem,1.375rem)] leading-[1.45]'

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-input border font-display font-semibold leading-none whitespace-nowrap no-underline transition-colors duration-200 active:translate-y-px'

const btnSize = {
  md: 'min-h-[52px] px-6 text-base',
  sm: 'min-h-11 px-4 text-sm',
}

export function btn({ quiet = false, size = 'md' }: { quiet?: boolean; size?: 'md' | 'sm' } = {}) {
  const tone = quiet
    ? 'border-current/35 bg-transparent text-inherit hover:border-board-type hover:bg-board-type/10 hover:text-board-type'
    : 'border-accent-2 bg-accent-2 text-cotton hover:border-accent hover:bg-accent hover:text-ink'
  return `${btnBase} ${btnSize[size]} ${tone} cursor-pointer`
}

export const fieldLabel = 'text-sm leading-tight font-medium text-ink-2'

export const input =
  'min-h-[52px] w-full min-w-0 rounded-input border border-transparent bg-paper-2 px-4 text-base text-ink transition-colors placeholder:text-muted hover:border-rule-2 focus-visible:border-accent-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-2 read-only:cursor-default'

export const badge =
  'inline-flex min-h-7 items-center gap-1 rounded-full bg-verified-pale px-2 text-xs leading-none font-semibold text-verified'

export const avatar =
  'grid size-12 flex-none place-items-center rounded-full bg-accent-pale font-display font-semibold text-accent-2'

export const photoFilter = 'saturate-[0.65] contrast-[0.97] sepia-[0.08]'
