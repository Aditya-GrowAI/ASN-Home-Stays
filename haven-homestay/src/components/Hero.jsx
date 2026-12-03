import { useNavigate } from 'react-router-dom'
import DatePicker from 'react-datepicker'
import { motion } from 'framer-motion'
import { CalendarDays, Users, BedDouble, Search } from 'lucide-react'
import { useBooking } from '../ctx'

export default function Hero() {
  const b = useBooking()
  const nav = useNavigate()
  const search = (e) => { e.preventDefault(); nav('/booking') }
  const Label = ({ icon: I, children }) => <span className="mb-1.5 flex items-center gap-1.5 text-xs text-white/70"><I size={14} />{children}</span>

  return (
    <section id="home" className="relative flex min-h-screen items-end overflow-hidden">
      <img
        src={b.settings.property_image_url || '/images/property.jpg'}
        alt={`${b.settings.property_name} exterior`}
        className="absolute inset-0 h-full w-full object-cover object-[50%_35%]"
        fetchPriority="high"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/30" />
      <div className="relative mx-auto w-full max-w-7xl px-5 pb-12 pt-36 lg:px-8 lg:pb-16">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
          <h1 className="h-display max-w-3xl text-5xl text-white sm:text-6xl lg:text-8xl">Find Your Perfect Stay</h1>
          <p className="mt-5 max-w-md text-lg text-white/80">{b.settings.property_tagline}</p>
        </motion.div>
        <motion.form
          onSubmit={search}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.9 }}
          className="glass mt-10 grid gap-4 rounded-[2rem] p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.7fr_1fr_auto] lg:items-end"
        >
          <label>
            <Label icon={CalendarDays}>Check-in</Label>
            <DatePicker
              selected={b.checkIn}
              onChange={(d) => { b.setCheckIn(d); if (b.checkOut && d >= b.checkOut) b.setCheckOut(null) }}
              minDate={new Date()}
              excludeDates={b.unavailableDates}
              placeholderText="Add date"
              className="field"
            />
          </label>
          <label>
            <Label icon={CalendarDays}>Check-out</Label>
            <DatePicker
              selected={b.checkOut}
              onChange={b.setCheckOut}
              minDate={b.checkIn ? new Date(b.checkIn.getTime() + 864e5) : new Date()}
              excludeDates={b.unavailableDates}
              placeholderText="Add date"
              className="field"
            />
          </label>
          <label>
            <Label icon={Users}>Guests</Label>
            <select className="field" value={b.guests} onChange={(e) => b.setGuests(+e.target.value)}>
              {Array.from({ length: b.room.max }, (_, i) => (
                <option key={i} value={i + 1}>{i + 1} guest{i ? 's' : ''}</option>
              ))}
            </select>
          </label>
          <label>
            <Label icon={BedDouble}>Room</Label>
            <select className="field" value={b.roomId} onChange={(e) => b.pickRoom(e.target.value)}>
              {b.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <button className="btn btn-amber h-[46px] sm:col-span-2 lg:col-span-1"><Search size={16} />Search availability</button>
        </motion.form>
      </div>
    </section>
  )
}
