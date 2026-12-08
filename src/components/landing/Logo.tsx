export function Logo({ className = '' }: { className?: string }) {
  return (
    <a
      href="#top"
      aria-label="ArtisansDirect, accueil"
      className={`inline-flex items-center gap-2 font-display leading-none font-semibold tracking-[-0.02em] text-inherit no-underline ${className || 'text-xl sm:text-2xl'}`}
    >
      <svg
        className="size-[1.6em]"
        viewBox="0 0 48 48"
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 22L24 5l20 17" className="stroke-accent" />
        <path d="M9 20v21h30V20M20 41V30h8v11" stroke="currentColor" />
      </svg>
      <span>
        Artisans<b className="font-semibold text-accent">Direct</b>
      </span>
    </a>
  )
}
