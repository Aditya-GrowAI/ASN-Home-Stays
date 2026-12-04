import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { ROOMS as FALLBACK_ROOMS, FEES as FALLBACK_FEES, PROPERTY as FALLBACK_PROPERTY, GALLERY as FALLBACK_GALLERY } from './data'
import { supabase } from './lib/supabase'

const Ctx = createContext(null)
export const useBooking = () => useContext(Ctx)
export const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN')

const DEFAULT_SETTINGS = {
  property_name: FALLBACK_PROPERTY.name,
  property_location: FALLBACK_PROPERTY.location,
  property_tagline: 'A place to unwind, reconnect, and experience comfort.',
  property_description: 'Spacious AC bedrooms, a sunlit living hall, stocked kitchen, shaded balcony and rooftop pergola.',
  property_image_url: FALLBACK_PROPERTY.image,
  contact_phone: '+91 00000 00000',
  contact_email: 'stay@asnhomestay.example',
  upi_id: '',
  upi_payee_name: FALLBACK_PROPERTY.name,
  qr_code_path: null,
  qr_code_url: null,
  advance_payment_type: 'percentage',
  advance_payment_value: 30,
  cleaning_fee: FALLBACK_FEES.cleaning,
  service_fee_rate: FALLBACK_FEES.service,
  gst_rate: FALLBACK_FEES.gst,
  payment_instructions: 'Scan the UPI QR code to pay the required advance amount. Enter your UPI transaction/UTR reference and upload a screenshot of the completed payment. Your booking will be confirmed once verified by our host.',
  booking_instructions: 'Check-in from 1:00 PM · Check-out by 11:00 AM. Valid government ID required on arrival.',
  gallery_images: FALLBACK_GALLERY,
}

function normalizeRoom(r) {
  const fallbackImg = FALLBACK_ROOMS.find((f) => f.id === r.id)?.image || '/images/ASNBed.jpeg'
  return {
    id: r.id,
    name: r.name,
    desc: r.description ?? r.desc ?? '',
    price: Number(r.price_per_night ?? r.price ?? 0),
    max: Number(r.max_guests ?? r.max ?? 1),
    image: r.image || fallbackImg,
    is_active: r.is_active ?? true,
    sort_order: r.sort_order ?? 0,
  }
}

export function BookingProvider({ children }) {
  const [rooms, setRooms] = useState(() => FALLBACK_ROOMS.map(normalizeRoom))
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [unavailableDates, setUnavailableDates] = useState([])
  const [checkIn, setCheckIn] = useState(null)
  const [checkOut, setCheckOut] = useState(null)
  const [guests, setGuests] = useState(2)
  const [roomId, setRoomId] = useState(() => FALLBACK_ROOMS[0]?.id ?? '')

  const refreshSiteData = useCallback(async () => {
    if (!supabase) return
    const [{ data: roomRows }, { data: siteRow }] = await Promise.all([
      supabase.from('rooms').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    ])
    if (roomRows && roomRows.length > 0) {
      const normalized = roomRows.map(normalizeRoom)
      setRooms(normalized)
      setRoomId((prev) => (normalized.some((r) => r.id === prev) ? prev : normalized[0].id))
    }
    if (siteRow) {
      const dbGallery = Array.isArray(siteRow.gallery_images) ? siteRow.gallery_images : []
      const isLegacySinglePhotoGallery = dbGallery.length === 0 || dbGallery.every((g) => g.src === '/images/property.jpg')
      setSettings({
        ...DEFAULT_SETTINGS,
        ...siteRow,
        property_name: !siteRow.property_name || siteRow.property_name === 'Haven House' ? 'ASN Home Stay' : siteRow.property_name,
        upi_payee_name: !siteRow.upi_payee_name || siteRow.upi_payee_name === 'Haven House' ? 'ASN Home Stay' : siteRow.upi_payee_name,
        contact_email: !siteRow.contact_email || siteRow.contact_email === 'stay@havenhouse.example' ? 'stay@asnhomestay.example' : siteRow.contact_email,
        advance_payment_value: Number(siteRow.advance_payment_value ?? 30),
        cleaning_fee: Number(siteRow.cleaning_fee ?? FALLBACK_FEES.cleaning),
        service_fee_rate: Number(siteRow.service_fee_rate ?? FALLBACK_FEES.service),
        gst_rate: Number(siteRow.gst_rate ?? FALLBACK_FEES.gst),
        gallery_images: isLegacySinglePhotoGallery ? FALLBACK_GALLERY : dbGallery,
      })
    }
  }, [])

  const refreshAvailability = useCallback(async (targetRoomId) => {
    if (!supabase) return
    const idToQuery = targetRoomId || roomId || null
    const { data, error } = await supabase.rpc('get_unavailable_dates', { p_room_id: idToQuery })
    if (!error && Array.isArray(data)) {
      const parsed = data.map((row) => {
        const [y, m, d] = String(row.unavailable_date).split('-').map(Number)
        return new Date(y, m - 1, d)
      })
      setUnavailableDates(parsed)
    }
  }, [roomId])

  useEffect(() => {
    refreshSiteData()
  }, [refreshSiteData])

  useEffect(() => {
    refreshAvailability(roomId)
  }, [roomId, refreshAvailability])

  const value = useMemo(() => {
    const room = rooms.find((r) => r.id === roomId) ?? rooms[0] ?? { id: '', name: '', price: 0, max: 1, desc: '', image: '/images/ASNBed.jpeg' }
    const nights = checkIn && checkOut ? Math.round((checkOut - checkIn) / 864e5) : 0
    const base = Math.round(nights * room.price)
    const cleaning = nights ? Math.round(settings.cleaning_fee) : 0
    const service = Math.round(base * settings.service_fee_rate)
    const gst = Math.round((base + cleaning + service) * settings.gst_rate)
    const total = Math.round(base + cleaning + service + gst)
    const advanceRequired = nights
      ? settings.advance_payment_type === 'fixed'
        ? Math.min(total, Math.max(0, Math.round(settings.advance_payment_value)))
        : Math.min(total, Math.max(0, Math.round(total * (settings.advance_payment_value / 100))))
      : 0

    return {
      rooms,
      settings,
      unavailableDates,
      checkIn,
      checkOut,
      guests,
      roomId: room.id,
      room,
      nights,
      base,
      cleaning,
      service,
      gst,
      total,
      advanceRequired,
      balanceDue: Math.max(0, total - advanceRequired),
      setCheckIn,
      setCheckOut,
      setRoomId,
      setGuests: (g) => setGuests(Math.max(1, Math.min(room.max, g))),
      setRange: ([a, b]) => { setCheckIn(a); setCheckOut(b) },
      pickRoom: (id) => {
        const target = rooms.find((r) => r.id === id) ?? room
        setRoomId(target.id)
        setGuests((g) => Math.min(g, target.max))
      },
      refreshSiteData,
      refreshAvailability,
    }
  }, [rooms, settings, unavailableDates, checkIn, checkOut, guests, roomId, refreshSiteData, refreshAvailability])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
