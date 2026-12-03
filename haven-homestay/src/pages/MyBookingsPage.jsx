import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Loader2, Eye, XCircle, PlusCircle } from 'lucide-react'
import { supabase, getSignedScreenshotUrl } from '../lib/supabase'
import { useAuth } from '../auth'
import { useBooking, inr } from '../ctx'
import { BOOKING_STATUS_META, PAYMENT_STATUS_META, formatDisplayDate } from '../lib/bookingStatus'
import AdvancePaymentSection from '../components/AdvancePaymentSection'

export default function MyBookingsPage() {
  const { user, loading: authLoading } = useAuth()
  const { settings } = useBooking()
  const [bookings, setBookings] = useState([])
  const [paymentsByBooking, setPaymentsByBooking] = useState({})
  const [loading, setLoading] = useState(true)
  const [selectedForPayment, setSelectedForPayment] = useState(null)
  const [screenshotModalUrl, setScreenshotModalUrl] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  const loadBookings = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [{ data: bRows, error: bErr }, { data: pRows, error: pErr }] = await Promise.all([
        supabase.from('bookings').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('payments').select('*').eq('user_id', user.id).order('submitted_at', { ascending: false }),
      ])
      if (bErr) throw bErr
      if (pErr) throw pErr

      const grouped = {}
      for (const p of pRows || []) {
        if (!grouped[p.booking_id]) grouped[p.booking_id] = []
        grouped[p.booking_id].push(p)
      }
      setBookings(bRows || [])
      setPaymentsByBooking(grouped)
    } catch (err) {
      setError(err.message || 'Could not load your bookings.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!authLoading) loadBookings()
  }, [authLoading, loadBookings])

  const openScreenshot = async (path) => {
    try {
      const url = await getSignedScreenshotUrl(path)
      if (url) setScreenshotModalUrl(url)
    } catch (err) {
      setError(err.message || 'Could not open screenshot.')
    }
  }

  const handleCancel = async (bookingId) => {
    if (!window.confirm('Cancel this pending booking?')) return
    setBusyId(bookingId)
    setError('')
    try {
      const { error: err } = await supabase.rpc('cancel_my_booking', { p_booking_id: bookingId })
      if (err) throw err
      await loadBookings()
      if (selectedForPayment?.id === bookingId) setSelectedForPayment(null)
    } catch (err) {
      setError(err.message || 'Could not cancel booking.')
    } finally {
      setBusyId(null)
    }
  }

  if (authLoading || loading) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center px-5 pt-32">
        <Loader2 className="animate-spin text-amber" size={28} />
      </section>
    )
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-xl px-5 pb-24 pt-36 text-center">
        <h1 className="h-display text-4xl">My Bookings</h1>
        <p className="mt-4 text-fog/70">Please sign in using the Login button in the top navigation bar to view your reservations and payment statuses.</p>
        <Link to="/booking" className="btn btn-amber mt-6">Go to Booking Page</Link>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-5xl px-5 pb-24 pt-32 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-4xl sm:text-5xl">My Bookings</h1>
          <p className="mt-2 text-sm text-fog/65">Track reservation status, upload advance payment proofs, and review verified payments.</p>
        </div>
        <Link to="/booking" className="btn btn-amber"><PlusCircle size={16} />New booking</Link>
      </div>

      {error && <p className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">{error}</p>}

      {selectedForPayment && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button onClick={() => setSelectedForPayment(null)} className="text-xs text-fog/70 underline hover:text-white">Close payment panel</button>
          </div>
          <AdvancePaymentSection
            booking={selectedForPayment}
            latestPayment={(paymentsByBooking[selectedForPayment.id] || [])[0]}
            settings={settings}
            onSubmitted={async () => {
              await loadBookings()
              setSelectedForPayment(null)
            }}
          />
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center">
          <CalendarDays className="mx-auto text-amber" size={36} />
          <h2 className="mt-4 font-display text-2xl text-white">No bookings yet</h2>
          <p className="mt-2 text-sm text-fog/65">Ready to plan your stay at {settings.property_name}?</p>
          <Link to="/booking" className="btn btn-amber mt-6">Reserve dates</Link>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((b) => {
            const meta = BOOKING_STATUS_META[b.status] || BOOKING_STATUS_META.pending_payment
            const payments = paymentsByBooking[b.id] || []
            const canUpload = b.status === 'pending_payment' || b.status === 'rejected'

            return (
              <article key={b.id} className="glass rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-fog/60">Ref · {b.booking_ref}</p>
                    <h2 className="mt-1 font-display text-2xl text-white">
                      {formatDisplayDate(b.check_in)} – {formatDisplayDate(b.check_out)}
                    </h2>
                    <p className="mt-1 text-sm text-fog/70">
                      {b.nights} night{b.nights > 1 ? 's' : ''} · {b.guests} guest{b.guests > 1 ? 's' : ''}
                    </p>
                  </div>
                  <span className={`inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold ${meta.cls}`}>
                    {meta.label}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-4 text-sm">
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="text-xs text-fog/60">Total</p>
                    <p className="font-semibold text-white">{inr(b.total_amount)}</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="text-xs text-fog/60">Advance Required</p>
                    <p className="font-semibold text-amber">{inr(b.advance_required)}</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="text-xs text-fog/60">Verified Paid</p>
                    <p className="font-semibold text-emerald-300">{inr(b.amount_paid)}</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="text-xs text-fog/60">Balance Due</p>
                    <p className="font-semibold text-white">{inr(b.balance_due)}</p>
                  </div>
                </div>

                {b.admin_notes && (
                  <p className="rounded-2xl bg-white/5 px-4 py-2.5 text-xs text-fog/80">
                    <b className="text-white">Host note:</b> {b.admin_notes}
                  </p>
                )}

                {payments.length > 0 && (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-fog/60">Payment submissions</p>
                    {payments.map((p) => {
                      const pMeta = PAYMENT_STATUS_META[p.verification_status] || PAYMENT_STATUS_META.pending
                      return (
                        <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3 text-xs">
                          <div>
                            <span className="font-semibold text-white">{inr(p.amount)}</span>
                            <span className="mx-2 text-fog/40">·</span>
                            <span className="text-fog/75">UTR: {p.upi_transaction_ref}</span>
                            {p.rejection_reason && <p className="mt-1 text-rose-300">Reason: {p.rejection_reason}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full border px-2.5 py-1 font-medium ${pMeta.cls}`}>{pMeta.label}</span>
                            {p.screenshot_path && p.screenshot_path !== 'admin-recorded' && (
                              <button type="button" onClick={() => openScreenshot(p.screenshot_path)} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-fog hover:bg-white/10">
                                <Eye size={13} /> Proof
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {canUpload && (
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button type="button" onClick={() => setSelectedForPayment(b)} className="btn btn-amber">
                      {b.status === 'rejected' ? 'Re-upload Payment Screenshot' : 'Pay Advance & Upload Screenshot'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleCancel(b.id)}
                      className="btn glass text-fog hover:bg-rose-500/20 hover:text-rose-200"
                    >
                      <XCircle size={15} /> Cancel Booking
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {screenshotModalUrl && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-5 backdrop-blur-sm" onClick={() => setScreenshotModalUrl(null)}>
          <div className="glass max-w-xl rounded-3xl bg-pine/95 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-lg text-white">Submitted Payment Proof</p>
              <button onClick={() => setScreenshotModalUrl(null)} className="text-xs text-fog/70 hover:text-white">Close</button>
            </div>
            <img src={screenshotModalUrl} alt="Payment proof" className="max-h-[70vh] rounded-2xl object-contain" />
          </div>
        </div>
      )}
    </section>
  )
}
