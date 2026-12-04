import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  LayoutDashboard, CalendarCheck2, IndianRupee, Settings, Bell,
  CheckCircle2, XCircle, Eye, Loader2, Search, Upload, Trash2,
  ShieldCheck, LogOut, RefreshCw, AlertCircle, CalendarX2
} from 'lucide-react'
import { supabase, getSignedScreenshotUrl } from '../lib/supabase'
import { useAuth } from '../auth'
import { useBooking, inr } from '../ctx'
import { BOOKING_STATUS_META, PAYMENT_STATUS_META, formatDisplayDate } from '../lib/bookingStatus'

const TABS = [
  ['overview', 'Overview', LayoutDashboard],
  ['bookings', 'Bookings', CalendarCheck2],
  ['revenue', 'Revenue', IndianRupee],
  ['website', 'Website & QR', Settings],
]

export default function AdminDashboard() {
  const { user, isAdmin, loading: authLoading, signOut } = useAuth()
  const { settings, rooms, refreshSiteData, refreshAvailability } = useBooking()

  const [tab, setTab] = useState('overview')
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [notifications, setNotifications] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [blockedDates, setBlockedDates] = useState([])
  const [allRooms, setAllRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState('')
  const [toast, setToast] = useState(null)

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Modals
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [screenshotModal, setScreenshotModal] = useState(null)

  // Revenue chart granularity
  const [revPeriod, setRevPeriod] = useState('month')

  // Website management forms
  const [siteForm, setSiteForm] = useState(null)
  const [roomEdits, setRoomEdits] = useState({})
  const [blockDateInput, setBlockDateInput] = useState('')
  const [blockRoomId, setBlockRoomId] = useState('')
  const [blockReason, setBlockReason] = useState('')

  const showToast = (type, msg) => {
    setToast({ type, msg })
    setTimeout(() => setToast(null), 4000)
  }

  const loadAdminData = useCallback(async () => {
    if (!supabase || !isAdmin) return
    setLoading(true)
    try {
      const [bRes, pRes, nRes, aRes, bdRes, rRes] = await Promise.all([
        supabase.from('bookings').select('*').order('created_at', { ascending: false }),
        supabase.from('payments').select('*').order('submitted_at', { ascending: false }),
        supabase.from('admin_notifications').select('*').order('created_at', { ascending: false }).limit(25),
        supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(40),
        supabase.from('blocked_dates').select('*').order('blocked_date', { ascending: true }),
        supabase.from('rooms').select('*').order('sort_order', { ascending: true }),
      ])
      if (bRes.error) throw bRes.error
      if (pRes.error) throw pRes.error
      setBookings(bRes.data || [])
      setPayments(pRes.data || [])
      setNotifications(nRes.data || [])
      setAuditLogs(aRes.data || [])
      setBlockedDates(bdRes.data || [])
      setAllRooms(rRes.data || [])

      const rMap = {}
      for (const r of rRes.data || []) {
        rMap[r.id] = { ...r, price_per_night: String(r.price_per_night), max_guests: String(r.max_guests) }
      }
      setRoomEdits(rMap)
      if (!blockRoomId && (rRes.data || []).length > 0) {
        setBlockRoomId(rRes.data[0].id)
      }
    } catch (err) {
      showToast('error', err.message || 'Failed to load admin data.')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, blockRoomId])

  useEffect(() => {
    if (isAdmin) loadAdminData()
  }, [isAdmin, loadAdminData])

  useEffect(() => {
    if (settings) {
      setSiteForm({
        property_name: settings.property_name || '',
        property_location: settings.property_location || '',
        property_tagline: settings.property_tagline || '',
        property_description: settings.property_description || '',
        property_image_url: settings.property_image_url || '',
        contact_phone: settings.contact_phone || '',
        contact_email: settings.contact_email || '',
        upi_id: settings.upi_id || '',
        upi_payee_name: settings.upi_payee_name || '',
        advance_payment_type: settings.advance_payment_type || 'percentage',
        advance_payment_value: String(settings.advance_payment_value ?? 30),
        cleaning_fee: String(settings.cleaning_fee ?? 800),
        service_fee_rate: String(Math.round((settings.service_fee_rate ?? 0.05) * 10000) / 100),
        gst_rate: String(Math.round((settings.gst_rate ?? 0.12) * 10000) / 100),
        payment_instructions: settings.payment_instructions || '',
        booking_instructions: settings.booking_instructions || '',
      })
    }
  }, [settings])

  const paymentsByBooking = useMemo(() => {
    const map = {}
    for (const p of payments) {
      if (!map[p.booking_id]) map[p.booking_id] = []
      map[p.booking_id].push(p)
    }
    return map
  }, [payments])

  const bookingById = useMemo(() => {
    const map = {}
    for (const b of bookings) map[b.id] = b
    return map
  }, [bookings])

  // Metrics (ONLY verified approved payments count toward revenue!)
  const metrics = useMemo(() => {
    const approvedPayments = payments.filter((p) => p.verification_status === 'approved')
    const totalRevenue = approvedPayments.reduce((s, p) => s + Number(p.amount), 0)
    const advanceReceived = approvedPayments
      .filter((p) => p.payment_type === 'advance' || p.payment_type === 'full')
      .reduce((s, p) => s + Number(p.amount), 0)
    const balanceReceived = approvedPayments
      .filter((p) => p.payment_type === 'balance')
      .reduce((s, p) => s + Number(p.amount), 0)

    const outstandingBalance = bookings
      .filter((b) => b.status === 'confirmed' || b.status === 'payment_verification_pending')
      .reduce((s, b) => s + Number(b.balance_due || 0), 0)

    return {
      totalBookings: bookings.length,
      confirmed: bookings.filter((b) => b.status === 'confirmed' || b.status === 'completed').length,
      pendingVerifications: bookings.filter((b) => b.status === 'payment_verification_pending').length,
      cancelled: bookings.filter((b) => b.status === 'cancelled').length,
      totalRevenue,
      advanceReceived,
      balanceReceived,
      outstandingBalance,
      unreadNotifications: notifications.filter((n) => !n.is_read).length,
    }
  }, [bookings, payments, notifications])

  // Revenue breakdown by day / month / year
  const revenueSeries = useMemo(() => {
    const approved = payments.filter((p) => p.verification_status === 'approved')
    const buckets = new Map()
    for (const p of approved) {
      const dt = new Date(p.verified_at || p.submitted_at)
      let key = ''
      if (revPeriod === 'day') {
        key = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      } else if (revPeriod === 'month') {
        key = dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
      } else {
        key = String(dt.getFullYear())
      }
      const cur = buckets.get(key) || { label: key, advance: 0, balance: 0, total: 0 }
      const amt = Number(p.amount)
      if (p.payment_type === 'balance') cur.balance += amt
      else cur.advance += amt
      cur.total += amt
      buckets.set(key, cur)
    }
    return Array.from(buckets.values())
  }, [payments, revPeriod])

  const maxRevBucket = Math.max(1, ...revenueSeries.map((r) => r.total))

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false
      if (dateFrom && b.check_in < dateFrom) return false
      if (dateTo && b.check_out > dateTo) return false
      if (!q) return true
      return (
        b.booking_ref?.toLowerCase().includes(q) ||
        b.customer_name?.toLowerCase().includes(q) ||
        b.customer_email?.toLowerCase().includes(q) ||
        b.customer_phone?.toLowerCase().includes(q)
      )
    })
  }, [bookings, search, statusFilter, dateFrom, dateTo])

  const viewScreenshot = async (path) => {
    try {
      const url = await getSignedScreenshotUrl(path)
      if (url) setScreenshotModal(url)
    } catch (err) {
      showToast('error', err.message || 'Could not load signed screenshot URL.')
    }
  }

  const verifyPayment = async (paymentId, decision, notes = '') => {
    setBusyKey(`pay-${paymentId}`)
    try {
      const { error } = await supabase.rpc('admin_verify_payment', {
        p_payment_id: paymentId,
        p_decision: decision,
        p_notes: notes || null,
      })
      if (error) throw error
      showToast('success', decision === 'approved' ? 'Payment approved & booking confirmed!' : 'Payment rejected.')
      setRejectTarget(null)
      setRejectReason('')
      await Promise.all([loadAdminData(), refreshAvailability()])
    } catch (err) {
      showToast('error', err.message || 'Payment verification failed.')
    } finally {
      setBusyKey('')
    }
  }

  const updateBookingStatus = async (bookingId, status, recordBalance = false) => {
    setBusyKey(`bk-${bookingId}`)
    try {
      const { error } = await supabase.rpc('admin_update_booking', {
        p_booking_id: bookingId,
        p_status: status,
        p_admin_notes: null,
        p_record_balance_payment: recordBalance,
      })
      if (error) throw error
      showToast('success', recordBalance ? 'Balance payment recorded.' : `Booking updated to ${status}.`)
      await Promise.all([loadAdminData(), refreshAvailability()])
      setSelectedBooking(null)
    } catch (err) {
      showToast('error', err.message || 'Could not update booking.')
    } finally {
      setBusyKey('')
    }
  }

  const markNotificationsRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id)
    if (!unreadIds.length) return
    await supabase.from('admin_notifications').update({ is_read: true }).in('id', unreadIds)
    await loadAdminData()
  }

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusyKey('qr-upload')
    try {
      const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
      const path = `qr-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('payment-qr').upload(path, file, { upsert: true, contentType: file.type })
      if (upErr) throw upErr

      if (settings.qr_code_path) {
        await supabase.storage.from('payment-qr').remove([settings.qr_code_path])
      }
      const { data: pub } = supabase.storage.from('payment-qr').getPublicUrl(path)
      const { error: dbErr } = await supabase
        .from('site_settings')
        .update({ qr_code_path: path, qr_code_url: pub.publicUrl, updated_by: user.id })
        .eq('id', 1)
      if (dbErr) throw dbErr

      showToast('success', 'UPI QR code uploaded successfully.')
      await refreshSiteData()
    } catch (err) {
      showToast('error', err.message || 'QR upload failed.')
    } finally {
      setBusyKey('')
    }
  }

  const removeQr = async () => {
    if (!window.confirm('Remove the current UPI payment QR code?')) return
    setBusyKey('qr-remove')
    try {
      if (settings.qr_code_path) {
        await supabase.storage.from('payment-qr').remove([settings.qr_code_path])
      }
      const { error } = await supabase
        .from('site_settings')
        .update({ qr_code_path: null, qr_code_url: null, updated_by: user.id })
        .eq('id', 1)
      if (error) throw error
      showToast('success', 'QR code removed.')
      await refreshSiteData()
    } catch (err) {
      showToast('error', err.message || 'Failed to remove QR code.')
    } finally {
      setBusyKey('')
    }
  }

  const handlePropertyImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusyKey('site-img')
    try {
      const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
      const path = `hero-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('site-assets').upload(path, file, { upsert: true, contentType: file.type })
      if (upErr) throw upErr
      const { data: pub } = supabase.storage.from('site-assets').getPublicUrl(path)
      setSiteForm((f) => ({ ...f, property_image_url: pub.publicUrl }))
      showToast('success', 'Hero image uploaded. Click Save Website Settings to publish.')
    } catch (err) {
      showToast('error', err.message || 'Image upload failed.')
    } finally {
      setBusyKey('')
    }
  }

  const saveSiteSettings = async (e) => {
    e.preventDefault()
    if (!siteForm) return
    setBusyKey('save-site')
    try {
      const { error } = await supabase
        .from('site_settings')
        .update({
          property_name: siteForm.property_name.trim(),
          property_location: siteForm.property_location.trim(),
          property_tagline: siteForm.property_tagline.trim(),
          property_description: siteForm.property_description.trim(),
          property_image_url: siteForm.property_image_url.trim(),
          contact_phone: siteForm.contact_phone.trim(),
          contact_email: siteForm.contact_email.trim(),
          upi_id: siteForm.upi_id.trim(),
          upi_payee_name: siteForm.upi_payee_name.trim(),
          advance_payment_type: siteForm.advance_payment_type,
          advance_payment_value: Number(siteForm.advance_payment_value) || 0,
          cleaning_fee: Number(siteForm.cleaning_fee) || 0,
          service_fee_rate: (Number(siteForm.service_fee_rate) || 0) / 100,
          gst_rate: (Number(siteForm.gst_rate) || 0) / 100,
          payment_instructions: siteForm.payment_instructions.trim(),
          booking_instructions: siteForm.booking_instructions.trim(),
          updated_by: user.id,
        })
        .eq('id', 1)
      if (error) throw error
      showToast('success', 'Website & payment settings saved.')
      await refreshSiteData()
    } catch (err) {
      showToast('error', err.message || 'Failed to save settings.')
    } finally {
      setBusyKey('')
    }
  }

  const saveRoom = async (roomId) => {
    const r = roomEdits[roomId]
    if (!r) return
    setBusyKey(`room-${roomId}`)
    try {
      const { error } = await supabase
        .from('rooms')
        .update({
          name: r.name.trim(),
          description: r.description.trim(),
          price_per_night: Number(r.price_per_night),
          max_guests: Number(r.max_guests),
          is_active: Boolean(r.is_active),
        })
        .eq('id', roomId)
      if (error) throw error
      showToast('success', `Updated ${r.name}.`)
      await Promise.all([loadAdminData(), refreshSiteData()])
    } catch (err) {
      showToast('error', err.message || 'Could not update room.')
    } finally {
      setBusyKey('')
    }
  }

  const addBlockedDate = async (e) => {
    e.preventDefault()
    if (!blockDateInput || !blockRoomId) return
    setBusyKey('block-date')
    try {
      const { error } = await supabase.from('blocked_dates').insert({
        room_id: blockRoomId,
        blocked_date: blockDateInput,
        reason: blockReason.trim() || 'Host blocked',
        created_by: user.id,
      })
      if (error) throw error
      setBlockDateInput('')
      setBlockReason('')
      showToast('success', 'Date blocked.')
      await Promise.all([loadAdminData(), refreshAvailability()])
    } catch (err) {
      showToast('error', err.message || 'Could not block date.')
    } finally {
      setBusyKey('')
    }
  }

  const removeBlockedDate = async (id) => {
    setBusyKey(`unblock-${id}`)
    try {
      const { error } = await supabase.from('blocked_dates').delete().eq('id', id)
      if (error) throw error
      showToast('success', 'Date unblocked.')
      await Promise.all([loadAdminData(), refreshAvailability()])
    } catch (err) {
      showToast('error', err.message || 'Could not unblock date.')
    } finally {
      setBusyKey('')
    }
  }

  if (authLoading) {
    return (
      <section className="mx-auto flex min-h-[70vh] items-center justify-center pt-28">
        <Loader2 className="animate-spin text-amber" size={30} />
      </section>
    )
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <section className="mx-auto max-w-7xl px-5 pb-24 pt-28 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-amber">
            <ShieldCheck size={14} /> Host Administration
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl text-white">ASN Home Stay Dashboard</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => { markNotificationsRead(); setTab('bookings'); setStatusFilter('payment_verification_pending') }}
            className="btn glass relative text-white hover:bg-white/20"
          >
            <Bell size={16} className={metrics.unreadNotifications ? 'text-amber' : ''} />
            Alerts
            {metrics.unreadNotifications > 0 && (
              <span className="rounded-full bg-amber px-2 py-0.5 text-[11px] font-bold text-ink">
                {metrics.unreadNotifications}
              </span>
            )}
          </button>
          <button onClick={loadAdminData} className="btn glass text-white hover:bg-white/20">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={signOut} className="btn glass text-fog hover:bg-rose-500/20 hover:text-rose-200">
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </div>

      {toast && (
        <div className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${toast.type === 'error' ? 'border-rose-400/35 bg-rose-500/15 text-rose-100' : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-100'}`}>
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          {toast.msg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
              tab === id ? 'bg-amber text-ink' : 'glass text-fog/85 hover:bg-white/15'
            }`}
          >
            <Icon size={16} />
            {label}
            {id === 'bookings' && metrics.pendingVerifications > 0 && (
              <span className={`rounded-full px-2 py-0.5 text-[11px] ${tab === id ? 'bg-ink text-amber' : 'bg-amber text-ink'}`}>
                {metrics.pendingVerifications}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* A. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Bookings" value={metrics.totalBookings} />
            <StatCard label="Confirmed Stays" value={metrics.confirmed} accent="text-emerald-300" />
            <StatCard
              label="Pending Verifications"
              value={metrics.pendingVerifications}
              accent="text-amber"
              highlight={metrics.pendingVerifications > 0}
              onClick={() => { setTab('bookings'); setStatusFilter('payment_verification_pending') }}
            />
            <StatCard label="Cancelled Bookings" value={metrics.cancelled} accent="text-fog/60" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total Verified Revenue" value={inr(metrics.totalRevenue)} accent="text-emerald-300" sub="Only approved payments counted" />
            <StatCard label="Advance Payments Received" value={inr(metrics.advanceReceived)} sub={`Balance collected: ${inr(metrics.balanceReceived)}`} />
            <StatCard label="Outstanding Balances" value={inr(metrics.outstandingBalance)} accent="text-amber" sub="Due from confirmed & pending guests" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl text-white">Recent Payment Alerts</h2>
                {metrics.unreadNotifications > 0 && (
                  <button onClick={markNotificationsRead} className="text-xs text-amber hover:underline">Mark all read</button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-fog/60">No payment notifications yet.</p>
              ) : (
                <ul className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {notifications.map((n) => (
                    <li key={n.id} className={`rounded-2xl border p-3.5 text-xs ${n.is_read ? 'border-white/10 bg-white/5 text-fog/70' : 'border-amber/40 bg-amber/10 text-white'}`}>
                      <p className="font-semibold">{n.title}</p>
                      <p className="mt-1 opacity-85">{n.message}</p>
                      <p className="mt-1 text-[11px] opacity-55">{new Date(n.created_at).toLocaleString('en-IN')}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="glass rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-xl text-white">Audit Trail</h2>
              {auditLogs.length === 0 ? (
                <p className="text-sm text-fog/60">No audit activity recorded yet.</p>
              ) : (
                <ul className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {auditLogs.slice(0, 15).map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white/5 px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-white">{a.action.replaceAll('_', ' ')}</p>
                        <p className="text-fog/65">
                          {a.old_status ? `${a.old_status} → ` : ''}{a.new_status || a.entity_type}
                          {a.metadata?.booking_ref ? ` · ${a.metadata.booking_ref}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-fog/50">{new Date(a.created_at).toLocaleDateString('en-IN')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* B. BOOKING MANAGEMENT */}
      {tab === 'bookings' && (
        <div className="space-y-5">
          <div className="glass grid gap-3 rounded-3xl p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="relative flex items-center">
              <Search size={15} className="absolute left-3.5 text-fog/50" />
              <input
                className="field pl-9"
                placeholder="Search name, email, ref…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select className="field" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="payment_verification_pending">Verification Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending_payment">Advance Pending</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <input className="field" type="date" aria-label="Check-in from" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <input className="field" type="date" aria-label="Check-out to" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>

          <div className="space-y-4">
            {filteredBookings.length === 0 ? (
              <div className="glass rounded-3xl p-10 text-center text-sm text-fog/60">No bookings match the current filters.</div>
            ) : (
              filteredBookings.map((b) => {
                const meta = BOOKING_STATUS_META[b.status] || BOOKING_STATUS_META.pending_payment
                const bPayments = paymentsByBooking[b.id] || []
                const pendingPay = bPayments.find((p) => p.verification_status === 'pending')

                return (
                  <article key={b.id} className="glass rounded-3xl p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">{b.booking_ref}</span>
                          <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${meta.cls}`}>{meta.label}</span>
                        </div>
                        <h3 className="mt-2 font-display text-2xl text-white">{b.customer_name}</h3>
                        <p className="text-xs text-fog/70">{b.customer_email} {b.customer_phone ? `· ${b.customer_phone}` : ''}</p>
                        <p className="mt-1 text-sm text-fog/85">
                          {formatDisplayDate(b.check_in)} – {formatDisplayDate(b.check_out)} ({b.nights} night{b.nights > 1 ? 's' : ''}, {b.guests} guests)
                        </p>
                      </div>
                      <div className="text-right text-sm">
                        <p className="text-xs text-fog/60">Total / Paid / Due</p>
                        <p className="font-semibold text-white">{inr(b.total_amount)}</p>
                        <p className="text-xs text-emerald-300">Paid: {inr(b.amount_paid)} · Due: {inr(b.balance_due)}</p>
                      </div>
                    </div>

                    {b.special_requests && (
                      <p className="rounded-2xl bg-white/5 px-3.5 py-2 text-xs text-fog/75">
                        <b>Guest note:</b> {b.special_requests}
                      </p>
                    )}

                    {/* Payment submissions for this booking */}
                    {bPayments.length > 0 && (
                      <div className="space-y-2 border-t border-white/10 pt-3">
                        {bPayments.map((p) => {
                          const pm = PAYMENT_STATUS_META[p.verification_status] || PAYMENT_STATUS_META.pending
                          return (
                            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/5 p-3.5 text-xs">
                              <div>
                                <span className="font-semibold text-white">{inr(p.amount)}</span>
                                <span className="mx-2 text-fog/40">·</span>
                                <span className="uppercase text-fog/70">{p.payment_type}</span>
                                <span className="mx-2 text-fog/40">·</span>
                                <span className="text-amber">UTR: {p.upi_transaction_ref}</span>
                                <p className="mt-1 text-[11px] text-fog/55">Submitted {new Date(p.submitted_at).toLocaleString('en-IN')}</p>
                                {p.rejection_reason && <p className="mt-1 text-rose-300">Rejected: {p.rejection_reason}</p>}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`rounded-full border px-2.5 py-1 font-medium ${pm.cls}`}>{pm.label}</span>
                                {p.screenshot_path && p.screenshot_path !== 'admin-recorded' && (
                                  <button type="button" onClick={() => viewScreenshot(p.screenshot_path)} className="btn glass !px-3 !py-1.5 text-xs text-white">
                                    <Eye size={13} /> View Screenshot
                                  </button>
                                )}
                                {p.verification_status === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyKey === `pay-${p.id}`}
                                      onClick={() => verifyPayment(p.id, 'approved')}
                                      className="btn bg-emerald-400 text-ink hover:brightness-110 !px-3.5 !py-1.5 text-xs"
                                    >
                                      <CheckCircle2 size={14} /> Approve Payment
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyKey === `pay-${p.id}`}
                                      onClick={() => { setRejectTarget(p); setRejectReason('') }}
                                      className="btn bg-rose-500/80 text-white hover:bg-rose-500 !px-3.5 !py-1.5 text-xs"
                                    >
                                      <XCircle size={14} /> Reject Payment
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Booking management actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                      <button type="button" onClick={() => setSelectedBooking(b)} className="text-fog/75 underline hover:text-white">
                        Full details & status controls
                      </button>
                      <div className="flex flex-wrap gap-2">
                        {!pendingPay && b.status === 'confirmed' && b.balance_due > 0 && (
                          <button
                            type="button"
                            disabled={busyKey === `bk-${b.id}`}
                            onClick={() => updateBookingStatus(b.id, 'confirmed', true)}
                            className="rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-1.5 font-medium text-emerald-200 hover:bg-emerald-400/25"
                          >
                            Record Balance ({inr(b.balance_due)})
                          </button>
                        )}
                        {b.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={busyKey === `bk-${b.id}`}
                            onClick={() => updateBookingStatus(b.id, 'completed')}
                            className="rounded-full border border-white/20 px-3 py-1.5 text-fog hover:bg-white/10"
                          >
                            Mark Completed
                          </button>
                        )}
                        {b.status !== 'cancelled' && b.status !== 'completed' && (
                          <button
                            type="button"
                            disabled={busyKey === `bk-${b.id}`}
                            onClick={() => window.confirm(`Cancel booking ${b.booking_ref}?`) && updateBookingStatus(b.id, 'cancelled')}
                            className="rounded-full border border-rose-400/30 px-3 py-1.5 text-rose-200 hover:bg-rose-500/20"
                          >
                            Cancel Booking
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* C. REVENUE MANAGEMENT */}
      {tab === 'revenue' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Verified Total Revenue" value={inr(metrics.totalRevenue)} accent="text-emerald-300" />
            <StatCard label="Verified Advances" value={inr(metrics.advanceReceived)} />
            <StatCard label="Verified Balances" value={inr(metrics.balanceReceived)} />
            <StatCard label="Outstanding Balances" value={inr(metrics.outstandingBalance)} accent="text-amber" />
          </div>

          {/* Chart */}
          <div className="glass rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl text-white">Verified Revenue Trend</h2>
                <p className="text-xs text-fog/60">Pending and rejected submissions are strictly excluded.</p>
              </div>
              <div className="flex gap-1 rounded-full bg-white/10 p-1 text-xs">
                {[['day', 'Daily'], ['month', 'Monthly'], ['year', 'Yearly']].map(([k, lbl]) => (
                  <button key={k} onClick={() => setRevPeriod(k)} className={`rounded-full px-3.5 py-1.5 font-semibold ${revPeriod === k ? 'bg-amber text-ink' : 'text-fog/75'}`}>
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {revenueSeries.length === 0 ? (
              <p className="py-10 text-center text-sm text-fog/60">No verified payments recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {revenueSeries.map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-white">{row.label}</span>
                      <span className="text-fog/80">
                        {inr(row.total)} <span className="text-fog/50">(Adv: {inr(row.advance)} · Bal: {inr(row.balance)})</span>
                      </span>
                    </div>
                    <div className="flex h-4 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="bg-amber transition-all duration-500"
                        style={{ width: `${(row.advance / maxRevBucket) * 100}%` }}
                        title={`Advance: ${inr(row.advance)}`}
                      />
                      <div
                        className="bg-emerald-400 transition-all duration-500"
                        style={{ width: `${(row.balance / maxRevBucket) * 100}%` }}
                        title={`Balance: ${inr(row.balance)}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Booking-wise Payment History */}
          <div className="glass overflow-hidden rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-white">Booking-Wise Payment History</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-fog/60">
                  <tr>
                    <th className="py-3 pr-4">Booking Ref</th>
                    <th className="py-3 pr-4">Guest</th>
                    <th className="py-3 pr-4">Type</th>
                    <th className="py-3 pr-4">UTR Reference</th>
                    <th className="py-3 pr-4">Amount</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {payments.map((p) => {
                    const bk = bookingById[p.booking_id]
                    const pm = PAYMENT_STATUS_META[p.verification_status] || PAYMENT_STATUS_META.pending
                    return (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-semibold text-white">{bk?.booking_ref || '—'}</td>
                        <td className="py-3 pr-4 text-fog/85">{bk?.customer_name || '—'}</td>
                        <td className="py-3 pr-4 uppercase text-fog/70">{p.payment_type}</td>
                        <td className="py-3 pr-4 text-fog/80">{p.upi_transaction_ref}</td>
                        <td className="py-3 pr-4 font-semibold text-white">{inr(p.amount)}</td>
                        <td className="py-3 pr-4">
                          <span className={`inline-block rounded-full border px-2.5 py-0.5 font-medium ${pm.cls}`}>{pm.label}</span>
                        </td>
                        <td className="py-3 text-fog/60">{new Date(p.verified_at || p.submitted_at).toLocaleDateString('en-IN')}</td>
                      </tr>
                    )
                  })}
                  {payments.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-fog/60">No payment submissions yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* D. WEBSITE MANAGEMENT */}
      {tab === 'website' && siteForm && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* QR & Payment Config */}
          <div className="glass rounded-3xl p-6 space-y-5">
            <h2 className="font-display text-2xl text-white">UPI Payment QR Code</h2>
            <div className="flex flex-wrap items-center gap-5">
              {settings.qr_code_url ? (
                <img src={settings.qr_code_url} alt="Current UPI QR Code" className="h-36 w-36 rounded-2xl bg-white p-2 object-contain" />
              ) : (
                <div className="grid h-36 w-36 place-items-center rounded-2xl border border-dashed border-white/25 text-center text-xs text-fog/55 p-3">
                  No QR code uploaded
                </div>
              )}
              <div className="space-y-3">
                <label className="btn btn-amber cursor-pointer">
                  {busyKey === 'qr-upload' ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                  {settings.qr_code_url ? 'Replace QR Code' : 'Upload QR Code'}
                  <input type="file" accept="image/*" onChange={handleQrUpload} className="sr-only" />
                </label>
                {settings.qr_code_url && (
                  <button type="button" disabled={busyKey === 'qr-remove'} onClick={removeQr} className="btn glass block text-rose-200 hover:bg-rose-500/20">
                    <Trash2 size={15} /> Remove QR
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={saveSiteSettings} className="space-y-4 border-t border-white/10 pt-5">
              <h3 className="font-display text-xl text-white">Advance & Website Settings</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-fog/70">UPI ID</label>
                  <input className="field" value={siteForm.upi_id} onChange={(e) => setSiteForm({ ...siteForm, upi_id: e.target.value })} placeholder="yourname@upi" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Payee Name</label>
                  <input className="field" value={siteForm.upi_payee_name} onChange={(e) => setSiteForm({ ...siteForm, upi_payee_name: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Advance Type</label>
                  <select className="field" value={siteForm.advance_payment_type} onChange={(e) => setSiteForm({ ...siteForm, advance_payment_type: e.target.value })}>
                    <option value="percentage">Percentage of Total (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">
                    {siteForm.advance_payment_type === 'fixed' ? 'Advance Amount (₹)' : 'Advance Percentage (%)'}
                  </label>
                  <input className="field" type="number" min="0" step="1" value={siteForm.advance_payment_value} onChange={(e) => setSiteForm({ ...siteForm, advance_payment_value: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Cleaning Fee (₹)</label>
                  <input className="field" type="number" min="0" value={siteForm.cleaning_fee} onChange={(e) => setSiteForm({ ...siteForm, cleaning_fee: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Service Fee (%) / GST (%)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input className="field" type="number" min="0" max="100" step="0.5" value={siteForm.service_fee_rate} onChange={(e) => setSiteForm({ ...siteForm, service_fee_rate: e.target.value })} />
                    <input className="field" type="number" min="0" max="100" step="0.5" value={siteForm.gst_rate} onChange={(e) => setSiteForm({ ...siteForm, gst_rate: e.target.value })} />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-fog/70">Payment Instructions (shown to guests)</label>
                <textarea className="field min-h-[76px]" value={siteForm.payment_instructions} onChange={(e) => setSiteForm({ ...siteForm, payment_instructions: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fog/70">Booking Instructions</label>
                <textarea className="field min-h-[64px]" value={siteForm.booking_instructions} onChange={(e) => setSiteForm({ ...siteForm, booking_instructions: e.target.value })} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Property Name</label>
                  <input className="field" value={siteForm.property_name} onChange={(e) => setSiteForm({ ...siteForm, property_name: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Location</label>
                  <input className="field" value={siteForm.property_location} onChange={(e) => setSiteForm({ ...siteForm, property_location: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Contact Phone</label>
                  <input className="field" value={siteForm.contact_phone} onChange={(e) => setSiteForm({ ...siteForm, contact_phone: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fog/70">Contact Email</label>
                  <input className="field" value={siteForm.contact_email} onChange={(e) => setSiteForm({ ...siteForm, contact_email: e.target.value })} />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-fog/70">Hero / Property Image</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input className="field flex-1" value={siteForm.property_image_url} onChange={(e) => setSiteForm({ ...siteForm, property_image_url: e.target.value })} />
                  <label className="btn glass cursor-pointer text-white">
                    <Upload size={14} /> Upload
                    <input type="file" accept="image/*" onChange={handlePropertyImageUpload} className="sr-only" />
                  </label>
                </div>
              </div>

              <button disabled={busyKey === 'save-site'} className="btn btn-amber w-full">
                {busyKey === 'save-site' && <Loader2 size={15} className="animate-spin" />}
                Save Website Settings
              </button>
            </form>
          </div>

          {/* Rooms Pricing & Availability */}
          <div className="space-y-6">
            <div className="glass rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-2xl text-white">Stay Pricing & Capacity</h2>
              {allRooms.map((r) => {
                const edit = roomEdits[r.id] || r
                return (
                  <div key={r.id} className="space-y-3 rounded-2xl bg-white/5 p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-fog/70">Name</label>
                        <input className="field" value={edit.name} onChange={(e) => setRoomEdits({ ...roomEdits, [r.id]: { ...edit, name: e.target.value } })} />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-xs text-fog/70">Price / night (₹)</label>
                          <input className="field" type="number" min="1" value={edit.price_per_night} onChange={(e) => setRoomEdits({ ...roomEdits, [r.id]: { ...edit, price_per_night: e.target.value } })} />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-fog/70">Max guests</label>
                          <input className="field" type="number" min="1" value={edit.max_guests} onChange={(e) => setRoomEdits({ ...roomEdits, [r.id]: { ...edit, max_guests: e.target.value } })} />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-fog/70">Description</label>
                      <input className="field" value={edit.description} onChange={(e) => setRoomEdits({ ...roomEdits, [r.id]: { ...edit, description: e.target.value } })} />
                    </div>
                    <button type="button" disabled={busyKey === `room-${r.id}`} onClick={() => saveRoom(r.id)} className="btn btn-light !py-2">
                      Save {edit.name}
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="glass rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-2xl text-white">Manage Blocked Dates</h2>
              <form onSubmit={addBlockedDate} className="grid gap-3 sm:grid-cols-3">
                <select className="field" value={blockRoomId} onChange={(e) => setBlockRoomId(e.target.value)}>
                  {(allRooms.length ? allRooms : rooms).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <input className="field" type="date" required value={blockDateInput} onChange={(e) => setBlockDateInput(e.target.value)} />
                <input className="field" placeholder="Reason (optional)" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} />
                <button disabled={busyKey === 'block-date'} className="btn btn-amber sm:col-span-3">
                  <CalendarX2 size={15} /> Block Date
                </button>
              </form>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {blockedDates.length === 0 ? (
                  <p className="text-xs text-fog/60">No manually blocked dates.</p>
                ) : (
                  blockedDates.map((bd) => (
                    <div key={bd.id} className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-2.5 text-xs">
                      <div>
                        <span className="font-semibold text-white">{formatDisplayDate(bd.blocked_date)}</span>
                        <span className="mx-2 text-fog/40">·</span>
                        <span className="text-fog/70">{bd.reason || 'Blocked'}</span>
                      </div>
                      <button type="button" disabled={busyKey === `unblock-${bd.id}`} onClick={() => removeBlockedDate(bd.id)} className="text-rose-300 hover:underline">
                        Unblock
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Payment Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 p-5 backdrop-blur-sm" onClick={() => setRejectTarget(null)}>
          <div className="glass w-full max-w-md rounded-3xl bg-pine/95 p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-2xl text-white">Reject Payment Proof</h3>
            <p className="text-xs text-fog/75">
              UTR: <b className="text-white">{rejectTarget.upi_transaction_ref}</b> · {inr(rejectTarget.amount)}.
              The guest will be notified to upload a corrected payment screenshot.
            </p>
            <textarea
              className="field min-h-[90px]"
              required
              placeholder="Reason (e.g. Amount mismatch, UTR not found in bank statement, blurry screenshot)"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="btn glass text-white">Cancel</button>
              <button
                type="button"
                disabled={busyKey === `pay-${rejectTarget.id}`}
                onClick={() => verifyPayment(rejectTarget.id, 'rejected', rejectReason)}
                className="btn bg-rose-500 text-white"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 p-5 backdrop-blur-sm" onClick={() => setSelectedBooking(null)}>
          <div className="glass w-full max-w-lg rounded-3xl bg-pine/95 p-6 space-y-4 text-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl text-white">Booking {selectedBooking.booking_ref}</h3>
              <button onClick={() => setSelectedBooking(null)} className="text-xs text-fog/70 hover:text-white">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-4 text-xs">
              <span className="text-fog/60">Guest</span><span className="text-white">{selectedBooking.customer_name}</span>
              <span className="text-fog/60">Email</span><span className="text-white">{selectedBooking.customer_email}</span>
              <span className="text-fog/60">Phone</span><span className="text-white">{selectedBooking.customer_phone || '—'}</span>
              <span className="text-fog/60">Dates</span><span className="text-white">{formatDisplayDate(selectedBooking.check_in)} – {formatDisplayDate(selectedBooking.check_out)}</span>
              <span className="text-fog/60">Base / Cleaning</span><span className="text-white">{inr(selectedBooking.base_amount)} / {inr(selectedBooking.cleaning_fee)}</span>
              <span className="text-fog/60">Service / GST</span><span className="text-white">{inr(selectedBooking.service_fee)} / {inr(selectedBooking.gst_amount)}</span>
              <span className="text-fog/60">Total / Advance</span><span className="text-white">{inr(selectedBooking.total_amount)} / {inr(selectedBooking.advance_required)}</span>
              <span className="text-fog/60">Verified Paid / Due</span><span className="text-emerald-300">{inr(selectedBooking.amount_paid)} / {inr(selectedBooking.balance_due)}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => updateBookingStatus(selectedBooking.id, 'confirmed')} className="btn bg-emerald-400 text-ink !py-2">Set Confirmed</button>
              <button onClick={() => updateBookingStatus(selectedBooking.id, 'completed')} className="btn btn-light !py-2">Mark Completed</button>
              <button onClick={() => updateBookingStatus(selectedBooking.id, 'cancelled')} className="btn bg-rose-500/80 text-white !py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Signed Screenshot Modal */}
      {screenshotModal && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/85 p-5 backdrop-blur-sm" onClick={() => setScreenshotModal(null)}>
          <div className="glass max-w-2xl rounded-3xl bg-pine/95 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-lg text-white">Customer Payment Screenshot (Private Signed URL)</p>
              <button onClick={() => setScreenshotModal(null)} className="text-xs text-fog/70 hover:text-white">Close</button>
            </div>
            <img src={screenshotModal} alt="Customer payment proof" className="max-h-[75vh] rounded-2xl object-contain" />
          </div>
        </div>
      )}
    </section>
  )
}

function StatCard({ label, value, accent = 'text-white', sub, highlight, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      className={`glass rounded-3xl p-5 text-left transition ${highlight ? 'border-amber/60 bg-amber/10' : ''} ${onClick ? 'hover:bg-white/15 cursor-pointer' : ''}`}
    >
      <p className="text-xs text-fog/65">{label}</p>
      <p className={`mt-2 font-display text-3xl ${accent}`}>{value}</p>
      {sub && <p className="mt-1 text-[11px] text-fog/55">{sub}</p>}
    </Tag>
  )
}
