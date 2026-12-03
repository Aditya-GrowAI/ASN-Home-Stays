export const BOOKING_STATUS_META = {
  pending_payment: {
    label: 'Advance Payment Required',
    cls: 'border-amber/40 bg-amber/15 text-amber',
  },
  payment_verification_pending: {
    label: 'Payment Verification Pending',
    cls: 'border-sky-400/40 bg-sky-400/15 text-sky-200',
  },
  confirmed: {
    label: 'Confirmed',
    cls: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200',
  },
  rejected: {
    label: 'Payment Rejected — Re-upload Needed',
    cls: 'border-rose-400/40 bg-rose-400/15 text-rose-200',
  },
  cancelled: {
    label: 'Cancelled',
    cls: 'border-white/20 bg-white/10 text-fog/60',
  },
  completed: {
    label: 'Completed',
    cls: 'border-teal/50 bg-teal/25 text-mist',
  },
}

export const PAYMENT_STATUS_META = {
  pending: {
    label: 'Verification Pending',
    cls: 'border-sky-400/40 bg-sky-400/15 text-sky-200',
  },
  approved: {
    label: 'Verified & Approved',
    cls: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    cls: 'border-rose-400/40 bg-rose-400/15 text-rose-200',
  },
}

export function formatIsoDate(date) {
  if (!date) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDisplayDate(value) {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(`${value}T00:00:00`) : value
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}
