import { Link } from 'react-router-dom'
import { Star, MapPin } from 'lucide-react'
import { motion } from 'framer-motion'
import { PROPERTY } from '../data'
import { inr, useBooking } from '../ctx'

export default function Featured() {
  const { pickRoom, rooms, settings } = useBooking()
  const lowestPrice = rooms.length ? Math.min(...rooms.map((r) => r.price)) : 0

  return (
    <section id="stay" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-24 lg:px-8">
      <h2 className="h-display max-w-xl text-4xl sm:text-5xl">Your private home away from home</h2>
      <div className="relative mt-14 grid gap-6 lg:grid-cols-12">
        <motion.article initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="relative overflow-hidden rounded-[2rem] lg:col-span-8 min-h-[460px]">
          <img src={settings.property_image_url || PROPERTY.image} alt={`${settings.property_name} facade`} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent" />
          <div className="relative flex h-full min-h-[460px] flex-col justify-end gap-3 p-6 sm:p-9">
            <span className="glass w-fit rounded-full px-3 py-1 text-xs text-white flex items-center gap-1">
              <Star size={12} className="fill-amber text-amber" />{PROPERTY.rating} · {PROPERTY.reviews} stays
            </span>
            <h3 className="font-display text-3xl text-white sm:text-4xl">{settings.property_name}</h3>
            <p className="flex items-center gap-1 text-sm text-white/80"><MapPin size={14} />{settings.property_location}</p>
            <p className="max-w-md text-white/80">{settings.property_description}</p>
          </div>
        </motion.article>
        <motion.aside
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.15 }}
          className="glass rounded-[2rem] bg-pine/80 p-6 lg:col-span-5 lg:col-start-8 lg:-ml-16 lg:mt-24 lg:self-end lg:absolute lg:right-0 lg:bottom-[-3rem] lg:w-[38%]"
        >
          <p className="text-sm text-fog/70">From</p>
          <p className="font-display text-4xl text-white">{inr(lowestPrice)}<span className="text-base text-fog/60"> / night</span></p>
          <ul className="mt-5 space-y-3">
            {rooms.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={r.image || '/images/ASNBed.jpeg'} alt={r.name} className="h-12 w-12 shrink-0 rounded-xl object-cover border border-white/15" loading="lazy" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{r.name}</p>
                    <p className="text-xs text-fog/60">Up to {r.max} guests · {inr(r.price)}</p>
                  </div>
                </div>
                <Link to="/booking" onClick={() => pickRoom(r.id)} className="btn btn-light shrink-0 !px-4 !py-2">View details</Link>
              </li>
            ))}
          </ul>
        </motion.aside>
      </div>
      <div className="h-0 lg:h-20" />
    </section>
  )
}
