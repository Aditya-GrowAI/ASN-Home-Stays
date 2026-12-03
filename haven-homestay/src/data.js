export const PROPERTY = { name: 'Haven House', location: 'Secunderabad, Telangana', rating: 4.9, reviews: 128, image: '/images/property.jpg' }
export const NAV = [['Home', 'home'], ['Stay', 'stay'], ['Amenities', 'amenities'], ['Gallery', 'gallery'], ['About', 'about'], ['Contact', 'contact']]
// Replace with API calls (GET /rooms, GET /availability) when the backend is ready.
export const ROOMS = [
  { id: 'full', name: 'Entire House', price: 4500, max: 6, desc: 'All bedrooms, living area, kitchen and rooftop pergola.' },
]
const d = (n) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x }
export const BOOKED = [3, 4, 5, 12, 13, 21, 22, 23, 24].map(d)
export const FEES = { gst: 0.12, service: 0.05, cleaning: 800 }
// Gallery crops of the single property photo; swap `src`/`pos` for real shots later.
const S = '/images/property.jpg'
export const GALLERY = [
  { src: S, size: '100%', pos: '50% 50%', alt: 'Full facade at midday', span: 'md:col-span-2 md:row-span-2' },
  { src: S, size: '260%', pos: '30% 30%', alt: 'Terracotta cladding with carved jaali panel', span: '' },
  { src: S, size: '260%', pos: '80% 100%', alt: 'Entrance gate and steps', span: '' },
  { src: S, size: '280%', pos: '70% 45%', alt: 'Glass-railed balcony', span: 'md:row-span-2' },
  { src: S, size: '300%', pos: '65% 0%', alt: 'Rooftop pergola', span: '' },
  { src: S, size: '240%', pos: '10% 85%', alt: 'Stone-clad base wall', span: 'md:col-span-2' },
]
export const REVIEWS = [
  { name: 'Ananya R.', from: 'Bengaluru', date: 'October 2026', stars: 5, text: 'Felt like a boutique hotel with the warmth of a family home. The balcony mornings were the highlight.' },
  { name: 'Karthik & Meera', from: 'Chennai', date: 'September 2026', stars: 5, text: 'Spotless, quiet and thoughtfully designed. Check-in took two minutes and the host answered every message fast.' },
  { name: 'Imran S.', from: 'Mumbai', date: 'August 2026', stars: 4, text: 'We booked the entire house for a family weekend. Plenty of space, a proper kitchen, and safe parking.' },
  { name: 'Priya D.', from: 'Hyderabad', date: 'July 2026', stars: 5, text: 'The carved panels and warm lighting at dusk are even better in person. We are already planning a return.' },
  { name: 'Daniel W.', from: 'London', date: 'June 2026', stars: 5, text: 'Great Wi-Fi for remote work, calm neighbourhood, and the rooftop is a lovely place to end the day.' },
]
