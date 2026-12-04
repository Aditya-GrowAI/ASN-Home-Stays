import { useEffect, useState } from 'react'
import DatePicker from 'react-datepicker'
import { Link } from 'react-router-dom'
import { Minus, Plus, Loader2, AlertCircle, Lock, ArrowRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import { useBooking, inr } from '../ctx'
import { formatIsoDate, formatDisplayDate } from '../lib/bookingStatus'
import AdvancePaymentSection from '../components/AdvancePaymentSection'

export default function BookingPage() {
  const b = useBooking()
  const { user, profile, signIn, signUp, resendConfirmation } = useAuth()

  const [guest, setGuest] = useState({ name: '', email: '', phone: '', requests: '' })
  const [authMode, setAuthMode] = useState('signin')
  const [authForm, setAuthForm] = useState({ fullName: '', phone: '', email: '', password: '' })
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [needsConfirm, setNeedsConfirm] = useState(false)

  const [bookingBusy, setBookingBusy] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [createdBooking, setCreatedBooking] = useState(null)
  const [latestPayment, setLatestPayment] = useState(null)

  useEffect(() => {
    if (user || profile) {
      setGuest((prev) => ({
        ...prev,
        name: prev.name || profile?.full_name || '',
        email: prev.email || profile?.email || user?.email || '',
        phone: prev.phone || profile?.phone || '',
      }))
    }
  }, [user, profile])

  const ready = b.nights > 0 && guest.name.trim().length >= 2 && guest.email.includes('@') && Boolean(user)
  const Row = ({ l, v, strong, accent }) => (
    <div className={`flex justify-between ${strong ? 'border-t border-white/15 pt-3 text-lg font-semibold text-white' : accent ? 'text-amber font-medium' : 'text-fog/75'}`}>
      <span>{l}</span>
      <span>{v}</span>
    </div>
  )

  const handleInlineAuth = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthNotice('')
    setNeedsConfirm(false)
    setAuthBusy(true)
    try {
      if (authMode === 'signin') {
        await signIn(authForm.email, authForm.password)
      } else {
        const res = await signUp({
          email: authForm.email,
          password: authForm.password,
          fullName: authForm.fullName || guest.name,
          phone: authForm.phone || guest.phone,
        })
        if (!res.session) {
          setNeedsConfirm(true)
          setAuthNotice('Account created! Please check your email inbox (or spam) to confirm your email, then sign in.')
          setAuthMode('signin')
        }
      }
      setAuthForm((f) => ({ ...f, password: '' }))
    } catch (err) {
      const msg = err.message || 'Authentication failed.'
      if (err.code === 'email_not_confirmed' || msg.toLowerCase().includes('email not confirmed')) {
        setNeedsConfirm(true)
        setAuthError('Your email is not confirmed yet. Check your inbox or click Resend confirmation below.')
      } else {
        setAuthError(msg)
      }
    } finally {
      setAuthBusy(false)
    }
  }

  const handleResendConfirm = async () => {
    if (!authForm.email.trim()) return
    setAuthBusy(true)
    setAuthError('')
    try {
      await resendConfirmation(authForm.email)
      setAuthNotice('Confirmation email resent! Check your inbox or spam folder.')
    } catch (err) {
      setAuthError(err.message || 'Could not resend confirmation email.')
    } finally {
      setAuthBusy(false)
    }
  }

  const createBooking = async (e) => {
    e.preventDefault()
    setBookingError('')
    if (!user) {
      setBookingError('Please sign in or create an account before creating a booking.')
      return
    }
    if (!b.checkIn || !b.checkOut || b.nights <= 0) {
      setBookingError('Please choose valid check-in and check-out dates.')
      return
    }
    setBookingBusy(true)
    try {
      const { data, error } = await supabase.rpc('create_booking', {
        p_room_id: b.room.id,
        p_check_in: formatIsoDate(b.checkIn),
        p_check_out: formatIsoDate(b.checkOut),
        p_guests: b.guests,
        p_customer_name: guest.name.trim(),
        p_customer_email: guest.email.trim(),
        p_customer_phone: guest.phone.trim() || null,
        p_special_requests: guest.requests.trim() || null,
      })
      if (error) throw error
      setCreatedBooking(data)
      await b.refreshAvailability(b.room.id)
    } catch (err) {
      setBookingError(err.message || 'Unable to create booking. Please check your dates and try again.')
    } finally {
      setBookingBusy(false)
    }
  }

  const reloadCreatedBooking = async (paymentRow) => {
    if (!createdBooking) return
    const { data } = await supabase
      .from('bookings')
      .select('*')
      .eq('id', createdBooking.id)
      .single()
    if (data) setCreatedBooking(data)
    if (paymentRow) setLatestPayment(paymentRow)
    await b.refreshAvailability(b.room.id)
  }

  return (
    <section className="mx-auto max-w-7xl px-5 pb-24 pt-32 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-4xl sm:text-6xl">Reserve your stay</h1>
          <p className="mt-2 text-sm text-fog/70">{b.settings.booking_instructions}</p>
        </div>
        {user && (
          <Link to="/my-bookings" className="btn glass text-white hover:bg-white/20">
            View My Bookings <ArrowRight size={15} />
          </Link>
        )}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          {!createdBooking ? (
            <form id="booking-form" onSubmit={createBooking} className="space-y-8">
              <div className="glass rounded-3xl p-5 sm:p-7">
                <h2 className="font-display text-2xl text-white">1. Choose dates</h2>
                <p className="mb-4 mt-1 text-sm text-fog/60">Struck-through dates are already booked or blocked.</p>
                <div className="flex justify-center overflow-x-auto">
                  <DatePicker
                    inline
                    selectsRange
                    startDate={b.checkIn}
                    endDate={b.checkOut}
                    onChange={b.setRange}
                    minDate={new Date()}
                    excludeDates={b.unavailableDates}
                    monthsShown={typeof window !== 'undefined' && window.innerWidth > 700 ? 2 : 1}
                  />
                </div>
              </div>

              <div className="glass rounded-3xl p-5 sm:p-7">
                <h2 className="font-display text-2xl text-white">2. Select a stay option</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Room">
                  {b.rooms.map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      role="radio"
                      aria-checked={b.roomId === r.id}
                      onClick={() => b.pickRoom(r.id)}
                      className={`rounded-2xl border p-4 text-left transition ${b.roomId === r.id ? 'border-amber bg-amber/10' : 'border-white/15 hover:bg-white/10'}`}
                    >
                      <p className="font-semibold text-white">{r.name}</p>
                      <p className="mt-1 text-xs text-fog/65">{r.desc}</p>
                      <p className="mt-3 text-sm text-amber">{inr(r.price)} / night</p>
                    </button>
                  ))}
                </div>
                <div className="mt-6 flex items-center justify-between rounded-2xl bg-white/5 p-4">
                  <div>
                    <p className="font-semibold text-white">Guests</p>
                    <p className="text-xs text-fog/60">Max {b.room.max} for this option</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <button type="button" aria-label="Fewer guests" onClick={() => b.setGuests(b.guests - 1)} className="glass grid h-10 w-10 place-items-center rounded-full"><Minus size={16} /></button>
                    <span className="w-6 text-center text-lg text-white" aria-live="polite">{b.guests}</span>
                    <button type="button" aria-label="More guests" onClick={() => b.setGuests(b.guests + 1)} className="glass grid h-10 w-10 place-items-center rounded-full"><Plus size={16} /></button>
                  </div>
                </div>
              </div>

              <div className="glass rounded-3xl p-5 sm:p-7 space-y-5">
                <h2 className="font-display text-2xl text-white">3. Account & Guest details</h2>

                {!user ? (
                  <div className="rounded-2xl border border-amber/30 bg-amber/5 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-sm font-semibold text-white">
                        <Lock size={15} className="text-amber" />
                        Sign in or create an account to reserve
                      </p>
                      <div className="flex gap-1 rounded-full bg-white/10 p-1 text-xs">
                        <button type="button" onClick={() => setAuthMode('signin')} className={`rounded-full px-3 py-1 font-medium ${authMode === 'signin' ? 'bg-amber text-ink' : 'text-fog/75'}`}>Sign in</button>
                        <button type="button" onClick={() => setAuthMode('signup')} className={`rounded-full px-3 py-1 font-medium ${authMode === 'signup' ? 'bg-amber text-ink' : 'text-fog/75'}`}>Sign up</button>
                      </div>
                    </div>
                    {authError && (
                      <div className="space-y-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                        <p>{authError}</p>
                        {needsConfirm && authForm.email && (
                          <button type="button" onClick={handleResendConfirm} className="underline font-semibold text-amber">
                            Resend confirmation email
                          </button>
                        )}
                      </div>
                    )}
                    {authNotice && <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">{authNotice}</p>}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {authMode === 'signup' && (
                        <>
                          <input className="field" placeholder="Full name" value={authForm.fullName} onChange={(e) => setAuthForm({ ...authForm, fullName: e.target.value })} />
                          <input className="field" placeholder="Phone number" value={authForm.phone} onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })} />
                        </>
                      )}
                      <input className="field" type="email" placeholder="Email address" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
                      <input className="field" type="password" placeholder="Password (min 6 chars)" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
                    </div>
                    <button type="button" disabled={authBusy} onClick={handleInlineAuth} className="btn btn-amber">
                      {authBusy && <Loader2 size={15} className="animate-spin" />}
                      {authMode === 'signin' ? 'Sign in to continue' : 'Create account & continue'}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-emerald-300/90">Signed in as {user.email}</p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <input className="field" required placeholder="Full name *" aria-label="Full name" value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
                  <input className="field" required type="email" placeholder="Email address *" aria-label="Email" value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />
                  <input className="field" type="tel" placeholder="Phone / WhatsApp number" aria-label="Phone" value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} />
                  <input className="field" placeholder="Arrival time or special requests (optional)" aria-label="Special requests" value={guest.requests} onChange={(e) => setGuest({ ...guest, requests: e.target.value })} />
                </div>

                {bookingError && (
                  <p className="flex items-center gap-2 rounded-2xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
                    <AlertCircle size={15} className="shrink-0" />
                    {bookingError}
                  </p>
                )}
              </div>
            </form>
          ) : (
            <AdvancePaymentSection
              booking={createdBooking}
              latestPayment={latestPayment}
              settings={b.settings}
              onSubmitted={reloadCreatedBooking}
            />
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="glass overflow-hidden rounded-3xl bg-pine/50">
            <div
              className="h-36 bg-cover bg-center"
              style={{ backgroundImage: `url(${b.settings.property_image_url || '/images/property.jpg'})` }}
              role="img"
              aria-label={b.settings.property_name}
            />
            <div className="space-y-3 p-6 text-sm">
              <h2 className="font-display text-2xl text-white">{b.room.name}</h2>
              <Row
                l="Dates"
                v={
                  createdBooking
                    ? `${formatDisplayDate(createdBooking.check_in)} – ${formatDisplayDate(createdBooking.check_out)}`
                    : b.nights
                      ? `${formatDisplayDate(b.checkIn)} – ${formatDisplayDate(b.checkOut)}`
                      : 'Select dates'
                }
              />
              <Row l="Guests" v={createdBooking ? createdBooking.guests : b.guests} />
              {(createdBooking ? createdBooking.nights > 0 : b.nights > 0) && (
                <>
                  <Row
                    l={`${inr(createdBooking ? createdBooking.nightly_rate : b.room.price)} × ${createdBooking ? createdBooking.nights : b.nights} night${(createdBooking ? createdBooking.nights : b.nights) > 1 ? 's' : ''}`}
                    v={inr(createdBooking ? createdBooking.base_amount : b.base)}
                  />
                  <Row l="Cleaning fee" v={inr(createdBooking ? createdBooking.cleaning_fee : b.cleaning)} />
                  <Row l={`Service fee (${Math.round(b.settings.service_fee_rate * 100)}%)`} v={inr(createdBooking ? createdBooking.service_fee : b.service)} />
                  <Row l={`GST (${Math.round(b.settings.gst_rate * 100)}%)`} v={inr(createdBooking ? createdBooking.gst_amount : b.gst)} />
                  <Row strong l="Total" v={inr(createdBooking ? createdBooking.total_amount : b.total)} />
                  <Row
                    accent
                    l={`Advance due now (${b.settings.advance_payment_type === 'fixed' ? 'Fixed' : `${b.settings.advance_payment_value}%`})`}
                    v={inr(createdBooking ? createdBooking.advance_required : b.advanceRequired)}
                  />
                  <Row l="Remaining balance" v={inr(createdBooking ? createdBooking.balance_due : b.balanceDue)} />
                </>
              )}

              {!createdBooking ? (
                <>
                  <button
                    form="booking-form"
                    type="submit"
                    disabled={!ready || bookingBusy}
                    className="btn btn-amber mt-2 w-full disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {bookingBusy && <Loader2 size={16} className="animate-spin" />}
                    {bookingBusy ? 'Creating reservation…' : 'Proceed to Advance Payment'}
                  </button>
                  {!ready && (
                    <p className="text-center text-xs text-fog/50">
                      {!user ? 'Sign in, pick dates, and fill your details to continue.' : 'Pick dates and add your details to continue.'}
                    </p>
                  )}
                </>
              ) : (
                <Link to="/my-bookings" className="btn btn-light mt-2 w-full">
                  Go to My Bookings
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
