import { Link } from 'react-router-dom'
import { Phone, Mail, MapPin, Instagram, Facebook, Twitter } from 'lucide-react'
import { NAV } from '../data'
import { useBooking } from '../ctx'

export default function Footer() {
  const { settings } = useBooking()

  return (
    <footer id="contact" className="scroll-mt-20 border-t border-white/10 bg-[#0b1214]">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-1">
          <p className="flex items-center gap-2.5 font-display text-xl text-white">
            <img src="/images/ASNLogo.jpeg" alt="ASN Home Stay Logo" className="h-9 w-9 rounded-xl bg-white p-0.5 object-cover" />
            {settings.property_name}
          </p>
          <p className="mt-4 text-sm text-fog/60">A warm, comfortable homestay for slow mornings and easy evenings.</p>
          <div className="mt-5 flex gap-3">
            {[[Instagram, 'Instagram'], [Facebook, 'Facebook'], [Twitter, 'Twitter']].map(([I, l]) => (
              <a key={l} href="#" aria-label={l} className="glass grid h-10 w-10 place-items-center rounded-full hover:bg-white/20"><I size={16} /></a>
            ))}
          </div>
        </div>
        <nav aria-label="Footer">
          <h3 className="font-display text-white">Explore</h3>
          <ul className="mt-4 space-y-2 text-sm text-fog/70">
            {NAV.map(([l, id]) => <li key={id}><Link className="hover:text-white" to={id === 'home' ? '/' : `/#${id}`}>{l}</Link></li>)}
            <li><Link className="hover:text-white" to="/booking">Book now</Link></li>
            <li><Link className="hover:text-white" to="/my-bookings">My Bookings</Link></li>
          </ul>
        </nav>
        <div>
          <h3 className="font-display text-white">Contact</h3>
          <ul className="mt-4 space-y-3 text-sm text-fog/70">
            <li className="flex gap-2"><Phone size={16} />{settings.contact_phone}</li>
            <li className="flex gap-2"><Mail size={16} />{settings.contact_email}</li>
            <li className="flex gap-2"><MapPin size={16} />{settings.property_location}</li>
          </ul>
        </div>
        <div>
          <h3 className="font-display text-white">Check-in Notes</h3>
          <div className="mt-4 grid min-h-[8rem] place-items-center rounded-2xl border border-dashed border-white/20 p-4 text-center text-xs text-fog/60">
            {settings.booking_instructions}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 px-5 py-5 text-center text-xs text-fog/50">
        © 2026 {settings.property_name}. <Link to="/privacy" className="underline">Privacy Policy</Link> · <Link to="/terms" className="underline">Terms and Conditions</Link> · <Link to="/admin/login" className="underline">Admin Portal</Link>
      </div>
    </footer>
  )
}
