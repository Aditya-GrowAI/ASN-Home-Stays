import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, ChevronLeft, ChevronRight, Expand } from 'lucide-react'
import { useBooking } from '../ctx'

export default function Gallery() {
  const { settings } = useBooking()
  const items = settings.gallery_images || []
  const [i, setI] = useState(null)
  const n = items.length
  const step = useCallback((d) => n && setI((x) => (x + d + n) % n), [n])

  useEffect(() => {
    if (i === null) return
    const k = (e) => (e.key === 'Escape' ? setI(null) : e.key === 'ArrowRight' ? step(1) : e.key === 'ArrowLeft' ? step(-1) : null)
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [i, step])

  return (
    <section id="gallery" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-24 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="h-display text-4xl sm:text-5xl">Gallery</h2>
          <p className="mt-2 text-sm text-fog/65">Explore the exterior, living hall, bedrooms, and kitchen at {settings.property_name}.</p>
        </div>
      </div>

      <div className="mt-10 grid auto-rows-[220px] grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 md:auto-rows-[240px]">
        {items.map((g, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            aria-label={`Open: ${g.alt}`}
            className={`group relative overflow-hidden rounded-3xl border border-white/10 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${g.span || ''}`}
          >
            <img
              src={g.src}
              alt={g.alt}
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent opacity-80 transition group-hover:opacity-95" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-4">
              <span className="text-sm font-medium text-white">{g.caption || g.alt}</span>
              <span className="glass grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/90 opacity-0 transition group-hover:opacity-100">
                <Expand size={14} />
              </span>
            </div>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {i !== null && items[i] && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Photo viewer"
            className="fixed inset-0 z-[70] grid place-items-center bg-black/90 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setI(null)}
          >
            <button className="absolute right-5 top-5 glass grid h-11 w-11 place-items-center rounded-full text-white hover:bg-white/20" aria-label="Close" onClick={() => setI(null)}><X /></button>
            <button className="absolute left-3 glass grid h-11 w-11 place-items-center rounded-full text-white hover:bg-white/20 sm:left-8" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); step(-1) }}><ChevronLeft /></button>
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85vh] max-w-5xl flex-col items-center gap-3"
            >
              <img
                src={items[i].src}
                alt={items[i].alt}
                className="max-h-[75vh] w-auto max-w-full rounded-3xl object-contain shadow-2xl"
              />
              <p className="text-center text-sm text-white/85">
                {items[i].caption || items[i].alt} · <span className="text-fog/60">{i + 1}/{n}</span>
              </p>
            </motion.div>
            <button className="absolute right-3 glass grid h-11 w-11 place-items-center rounded-full text-white hover:bg-white/20 sm:right-8" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); step(1) }}><ChevronRight /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
