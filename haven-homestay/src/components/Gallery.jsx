import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useBooking } from '../ctx'

const bg = (g) => ({
  backgroundImage: `url(${g.src})`,
  backgroundSize: g.size || 'cover',
  backgroundPosition: g.pos || '50% 50%',
  backgroundRepeat: 'no-repeat',
})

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
      <h2 className="h-display text-4xl sm:text-5xl">Gallery</h2>
      <div className="mt-10 grid auto-rows-[200px] grid-cols-2 gap-4 md:grid-cols-4 md:auto-rows-[230px]">
        {items.map((g, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            aria-label={`Open: ${g.alt}`}
            className={`group overflow-hidden rounded-3xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${g.span || ''}`}
          >
            <div className="h-full w-full transition duration-700 group-hover:scale-110" style={bg(g)} role="img" aria-label={g.alt} />
          </button>
        ))}
      </div>
      <AnimatePresence>
        {i !== null && items[i] && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Photo viewer"
            className="fixed inset-0 z-[70] grid place-items-center bg-black/90 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setI(null)}
          >
            <button className="absolute right-5 top-5 glass grid h-11 w-11 place-items-center rounded-full text-white" aria-label="Close" onClick={() => setI(null)}><X /></button>
            <button className="absolute left-3 glass grid h-11 w-11 place-items-center rounded-full text-white sm:left-8" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); step(-1) }}><ChevronLeft /></button>
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="aspect-[4/3] w-full max-w-5xl rounded-3xl max-h-[80vh]"
              style={{
                ...bg(items[i]),
                backgroundSize: !items[i].size || items[i].size === '100%' || items[i].size === 'cover'
                  ? 'cover'
                  : `${parseInt(items[i].size, 10) * 0.6}%`,
              }}
              role="img"
              aria-label={items[i].alt}
            />
            <p className="absolute bottom-6 text-sm text-white/80">{items[i].alt} · {i + 1}/{n}</p>
            <button className="absolute right-3 glass grid h-11 w-11 place-items-center rounded-full text-white sm:right-8" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); step(1) }}><ChevronRight /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
