import { useState } from 'react'
import { Upload, QrCode, Copy, Check, AlertCircle, Clock, CheckCircle2, XCircle, Loader2, ShieldAlert } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import { inr } from '../ctx'
import { BOOKING_STATUS_META } from '../lib/bookingStatus'

export default function AdvancePaymentSection({ booking, latestPayment, settings, onSubmitted }) {
  const { user } = useAuth()
  const [upiRef, setUpiRef] = useState('')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  if (!booking) return null

  const statusMeta = BOOKING_STATUS_META[booking.status] || BOOKING_STATUS_META.pending_payment
  const canSubmitProof = booking.status === 'pending_payment' || booking.status === 'rejected'

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0]
    setError('')
    if (!selected) {
      setFile(null)
      setPreviewUrl(null)
      return
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError('Screenshot must be 5 MB or smaller.')
      return
    }
    setFile(selected)
    if (selected.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(selected))
    } else {
      setPreviewUrl(null)
    }
  }

  const copyUpi = async () => {
    if (!settings?.upi_id) return
    await navigator.clipboard.writeText(settings.upi_id)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const submitProof = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!user) {
      setError('Please sign in to upload your payment proof.')
      return
    }
    if (upiRef.trim().length < 4) {
      setError('Please enter your valid UPI transaction / UTR reference number.')
      return
    }
    if (!file) {
      setError('Please attach a screenshot of your UPI payment.')
      return
    }

    setBusy(true)
    try {
      const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
      const path = `${user.id}/${booking.id}/${Date.now()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from('payment-screenshots')
        .upload(path, file, { upsert: false, contentType: file.type })

      if (uploadError) throw uploadError

      const { data: paymentRow, error: rpcError } = await supabase.rpc('submit_payment_proof', {
        p_booking_id: booking.id,
        p_upi_ref: upiRef.trim(),
        p_screenshot_path: path,
      })

      if (rpcError) throw rpcError

      setUpiRef('')
      setFile(null)
      setPreviewUrl(null)
      setSuccess('Payment screenshot submitted! Your booking is now pending host verification.')
      if (onSubmitted) await onSubmitted(paymentRow)
    } catch (err) {
      setError(err.message || 'Could not submit payment proof. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="glass rounded-3xl p-5 sm:p-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-fog/60">Booking Reference · {booking.booking_ref}</p>
          <h2 className="mt-1 font-display text-2xl text-white">Advance Payment & Verification</h2>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${statusMeta.cls}`}>
          {booking.status === 'confirmed' && <CheckCircle2 size={14} />}
          {booking.status === 'payment_verification_pending' && <Clock size={14} />}
          {booking.status === 'rejected' && <XCircle size={14} />}
          {statusMeta.label}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white/5 p-4">
          <p className="text-xs text-fog/60">Total Stay Amount</p>
          <p className="mt-1 font-display text-2xl text-white">{inr(booking.total_amount)}</p>
        </div>
        <div className="rounded-2xl border border-amber/30 bg-amber/10 p-4">
          <p className="text-xs text-amber">Required Advance Payment</p>
          <p className="mt-1 font-display text-2xl text-white">{inr(booking.advance_required)}</p>
        </div>
        <div className="rounded-2xl bg-white/5 p-4">
          <p className="text-xs text-fog/60">Balance Due Later</p>
          <p className="mt-1 font-display text-2xl text-white">{inr(booking.balance_due)}</p>
        </div>
      </div>

      {booking.status === 'rejected' && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-400/35 bg-rose-500/15 p-4 text-sm text-rose-100">
          <ShieldAlert size={18} className="mt-0.5 shrink-0 text-rose-300" />
          <div>
            <p className="font-semibold">Previous payment submission was rejected</p>
            <p className="mt-1 text-xs text-rose-200/85">
              Reason: {latestPayment?.rejection_reason || booking.admin_notes || 'Unable to verify transaction. Please upload a clear, valid UPI payment screenshot.'}
            </p>
          </div>
        </div>
      )}

      {booking.status === 'payment_verification_pending' && (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-400/35 bg-sky-500/15 p-4 text-sm text-sky-100">
          <Clock size={18} className="mt-0.5 shrink-0 text-sky-300" />
          <div>
            <p className="font-semibold">Payment Verification Pending</p>
            <p className="mt-1 text-xs text-sky-100/80">
              We received your payment screenshot{latestPayment?.upi_transaction_ref ? ` (UTR: ${latestPayment.upi_transaction_ref})` : ''}. Our host will verify it against the bank statement and confirm your booking shortly.
            </p>
          </div>
        </div>
      )}

      {booking.status === 'confirmed' && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-4 text-sm text-emerald-100">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-300" />
          <div>
            <p className="font-semibold">Advance Verified & Booking Confirmed</p>
            <p className="mt-1 text-xs text-emerald-100/80">
              Paid so far: {inr(booking.amount_paid)}. Remaining balance due at check-in: {inr(booking.balance_due)}.
            </p>
          </div>
        </div>
      )}

      {canSubmitProof && (
        <div className="grid gap-6 md:grid-cols-[240px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/15 bg-white/5 p-5 text-center">
            {settings?.qr_code_url ? (
              <img
                src={settings.qr_code_url}
                alt="UPI Payment QR Code"
                className="h-44 w-44 rounded-xl bg-white p-2 object-contain"
              />
            ) : (
              <div className="grid h-44 w-44 place-items-center rounded-xl border border-dashed border-white/25 bg-ink/40 p-4 text-fog/50">
                <div>
                  <QrCode size={40} className="mx-auto mb-2 text-amber/70" />
                  <p className="text-xs">QR code will appear once uploaded by the host</p>
                </div>
              </div>
            )}
            <p className="mt-3 text-xs font-medium text-white">{settings?.upi_payee_name || 'ASN Home Stay'}</p>
            {settings?.upi_id && (
              <button
                type="button"
                onClick={copyUpi}
                className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-fog hover:bg-white/20"
              >
                {copied ? <Check size={12} className="text-emerald-300" /> : <Copy size={12} />}
                {copied ? 'Copied UPI ID' : settings.upi_id}
              </button>
            )}
          </div>

          <form onSubmit={submitProof} className="space-y-4">
            <div className="rounded-2xl bg-white/5 p-4 text-xs leading-relaxed text-fog/80">
              <p className="font-semibold text-white">How to complete payment</p>
              <p className="mt-1">{settings?.payment_instructions}</p>
            </div>

            {error && (
              <p className="flex items-center gap-2 rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle size={15} className="shrink-0" />
                {error}
              </p>
            )}
            {success && (
              <p className="flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">
                <CheckCircle2 size={15} className="shrink-0" />
                {success}
              </p>
            )}

            <div>
              <label className="mb-1.5 block text-xs text-fog/75">UPI Transaction ID / UTR Reference *</label>
              <input
                className="field"
                required
                placeholder="e.g. 432198765432 or UPI Ref"
                value={upiRef}
                onChange={(e) => setUpiRef(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-fog/75">Upload Payment Screenshot (PNG, JPG, WEBP or PDF · max 5 MB) *</label>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/25 bg-white/5 px-4 py-5 text-center transition hover:border-amber/60 hover:bg-white/10">
                <Upload size={20} className="text-amber" />
                <span className="mt-2 text-xs text-white/85">
                  {file ? file.name : 'Click to choose payment screenshot'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {previewUrl && (
                <img src={previewUrl} alt="Selected screenshot preview" className="mt-3 max-h-40 rounded-xl border border-white/15 object-contain" />
              )}
            </div>

            <button disabled={busy} className="btn btn-amber w-full disabled:opacity-50">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
              {busy ? 'Submitting proof…' : `Submit ${inr(booking.advance_required)} Payment Proof`}
            </button>
            <p className="text-[11px] text-fog/55">
              Note: Uploading a screenshot marks your booking as <b>Payment Verification Pending</b>. Confirmation happens after manual host verification.
            </p>
          </form>
        </div>
      )}
    </div>
  )
}
