import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, User, CalendarCheck, ShieldCheck } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { NAV } from '../data'
import { useAuth } from '../auth'
import { useBooking } from '../ctx'
import LoginModal from './LoginModal'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [login, setLogin] = useState(false)
  const { user, profile, isAdmin, signOut } = useAuth()
  const { settings } = useBooking()
  const { pathname } = useLocation()

  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 60)
    f()
    window.addEventListener('scroll', f)
    return () => window.removeEventListener('scroll', f)
  }, [])

  useEffect(() => setOpen(false), [pathname])

  const link = (id) => (id === 'home' ? '/' : `/#${id}`)
  const displayName = profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Account'

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition duration-500 ${scrolled || open || pathname !== '/' ? 'bg-ink/75 backdrop-blur-xl border-b border-white/10' : ''}`}>
      <nav aria-label="Primary" className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 font-display text-xl text-white" aria-label={`${settings.property_name} home`}>
          <img
            src="/images/ASNLogo.jpeg"
            alt="ASN Home Stay Logo"
            className="h-10 w-10 rounded-xl bg-white p-0.5 object-cover shadow-sm"
          />
          <span>{settings.property_name}</span>
        </Link>
        <ul className="hidden lg:flex items-center gap-7 text-sm text-white/80">
          {NAV.map(([label, id]) => (
            <li key={id}><Link to={link(id)} className="hover:text-white transition">{label}</Link></li>
          ))}
          {user && (
            <li><Link to="/my-bookings" className="hover:text-white transition flex items-center gap-1.5"><CalendarCheck size={14} />My Bookings</Link></li>
          )}
          {isAdmin && (
            <li><Link to="/admin" className="text-amber hover:brightness-110 transition flex items-center gap-1.5"><ShieldCheck size={14} />Admin</Link></li>
          )}
        </ul>
        <div className="hidden lg:flex items-center gap-3">
          <button
            onClick={() => (user ? signOut() : setLogin(true))}
            className="btn glass text-white hover:bg-white/20"
          >
            <User size={16} />
            {user ? `${displayName} · Log out` : 'Login'}
          </button>
          <Link to="/booking" className="btn btn-amber">Book now</Link>
        </div>
        <button
          className="lg:hidden grid h-11 w-11 place-items-center rounded-full glass text-white"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          {open ? <X /> : <Menu />}
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="lg:hidden overflow-hidden">
            <ul className="px-5 pb-6 space-y-1">
              {NAV.map(([label, id]) => (
                <li key={id}><Link to={link(id)} onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 text-lg text-white/90 hover:bg-white/10">{label}</Link></li>
              ))}
              {user && (
                <li><Link to="/my-bookings" onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 text-lg text-white/90 hover:bg-white/10">My Bookings</Link></li>
              )}
              {isAdmin && (
                <li><Link to="/admin" onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 text-lg text-amber hover:bg-white/10">Admin Dashboard</Link></li>
              )}
              <li className="flex gap-3 pt-3">
                <button onClick={() => { setOpen(false); user ? signOut() : setLogin(true) }} className="btn glass text-white flex-1">
                  {user ? 'Log out' : 'Login'}
                </button>
                <Link to="/booking" className="btn btn-amber flex-1">Book now</Link>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
      <LoginModal open={login} onClose={() => setLogin(false)} />
    </header>
  )
}
