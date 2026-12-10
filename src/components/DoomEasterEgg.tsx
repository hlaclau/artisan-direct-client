import { useEffect, useRef, useState } from 'react'

const PULL_DISTANCE = 72

export function DoomEasterEgg() {
  const [isOpen, setIsOpen] = useState(false)
  const pullStart = useRef<{ x: number; y: number } | null>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const start = pullStart.current
      if (!start) return

      const pullLeft = start.x - event.clientX
      const pullDown = event.clientY - start.y
      if (pullLeft >= PULL_DISTANCE && pullDown >= PULL_DISTANCE) {
        pullStart.current = null
        setIsOpen(true)
      }
    }

    const handlePointerEnd = () => {
      pullStart.current = null
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerEnd)
    window.addEventListener('pointercancel', handlePointerEnd)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerEnd)
      window.removeEventListener('pointercancel', handlePointerEnd)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    closeButton.current?.focus()
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      previouslyFocused?.focus()
    }
  }, [isOpen])

  return (
    <>
      <button
        type="button"
        aria-label="Ouvrir le jeu DOOM"
        className="fixed right-0 top-0 z-40 h-10 w-10 cursor-nwse-resize touch-none bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
        onClick={() => setIsOpen(true)}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          pullStart.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerCancel={() => {
          pullStart.current = null
        }}
      />

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="doom-dialog-title"
            className="w-full max-w-[832px] rounded-xl border border-stone-700 bg-stone-950 p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="doom-dialog-title" className="text-lg font-bold text-white">
                DOOM
              </h2>
              <button
                ref={closeButton}
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-md px-3 py-1 text-sm font-medium text-white hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"
              >
                Fermer
              </button>
            </div>
            <iframe
              src="https://diekmann.github.io/wasm-fizzbuzz/doom/"
              width={800}
              height={600}
              title="DOOM"
              allow="autoplay; fullscreen"
              allowFullScreen
              className="aspect-[4/3] max-h-[calc(100vh-8rem)] w-full border-0"
            />
          </section>
        </div>
      )}
    </>
  )
}
