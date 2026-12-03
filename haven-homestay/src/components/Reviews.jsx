import { useRef } from 'react'
import { Star, ChevronLeft, ChevronRight } from 'lucide-react'
import { REVIEWS } from '../data'
export default function Reviews() {
  const ref = useRef(null)
  const go = (d) => ref.current.scrollBy({ left: d * 360, behavior: 'smooth' })
  return (
    <section id="reviews" className="py-24">
      <div className="mx-auto flex max-w-7xl items-end justify-between px-5 lg:px-8">
        <h2 className="h-display text-4xl sm:text-5xl">What guests say</h2>
        <div className="flex gap-2">{[[-1, ChevronLeft, 'Previous reviews'], [1, ChevronRight, 'Next reviews']].map(([d, I, l]) => <button key={d} onClick={() => go(d)} aria-label={l} className="glass grid h-11 w-11 place-items-center rounded-full text-white hover:bg-white/20"><I /></button>)}</div>
      </div>
      <div ref={ref} className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]" tabIndex={0} aria-label="Guest reviews">
        {REVIEWS.map((r) => (
          <article key={r.name} className="glass flex w-[85%] shrink-0 snap-start flex-col justify-between rounded-3xl bg-pine/40 p-7 sm:w-[340px]">
            <div><div className="flex gap-0.5" aria-label={`${r.stars} out of 5 stars`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={16} className={i < r.stars ? 'fill-amber text-amber' : 'text-white/25'} />)}</div>
              <p className="mt-4 leading-relaxed text-white/85">“{r.text}”</p></div>
            <footer className="mt-6 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-teal font-display text-lg text-white">{r.name[0]}</span>
              <div><p className="text-sm font-semibold text-white">{r.name}</p><p className="text-xs text-fog/60">{r.from} · Stayed {r.date}</p></div>
            </footer>
          </article>))}
      </div>
    </section>
  )
}
