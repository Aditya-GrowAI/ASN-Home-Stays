export const PROPERTY = {
  name: 'ASN Home Stay',
  location: 'Secunderabad, Telangana',
  rating: 4.9,
  reviews: 128,
  image: '/images/property.jpg',
  logo: '/images/ASNLogo.jpeg',
}

export const NAV = [
  ['Home', 'home'],
  ['Stay', 'stay'],
  ['Amenities', 'amenities'],
  ['Gallery', 'gallery'],
  ['About', 'about'],
  ['Contact', 'contact'],
]

export const ROOMS = [
  {
    id: 'full',
    name: 'Entire House',
    price: 4500,
    max: 6,
    desc: 'All AC bedrooms, spacious living hall, stocked kitchen, balcony and rooftop pergola.',
    image: '/images/ASNBed.jpeg',
  },
]

const d = (n) => {
  const x = new Date()
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() + n)
  return x
}
export const BOOKED = [3, 4, 5, 12, 13, 21, 22, 23, 24].map(d)

export const FEES = { gst: 0.12, service: 0.05, cleaning: 800 }

export const GALLERY = [
  {
    src: '/images/property.jpg',
    alt: 'ASN Home Stay exterior facade',
    caption: 'Exterior Facade & Gated Entrance',
    span: 'md:col-span-2 md:row-span-2',
  },
  {
    src: '/images/ASNHall.jpeg',
    alt: 'Spacious living hall with plush sofas and balcony access',
    caption: 'Living Hall & Lounge',
    span: 'md:col-span-2',
  },
  {
    src: '/images/ASNBed.jpeg',
    alt: 'Air-conditioned master bedroom with wooden double bed',
    caption: 'Master AC Bedroom',
    span: '',
  },
  {
    src: '/images/ASNBed1.jpeg',
    alt: 'Bright second AC bedroom with curved ceiling',
    caption: 'Guest AC Bedroom',
    span: '',
  },
  {
    src: '/images/ASNKitchen.jpeg',
    alt: 'Open kitchen with gas stove, cookware and refrigerator',
    caption: 'Kitchen & Refrigerator',
    span: 'md:col-span-2',
  },
]

export const REVIEWS = [
  { name: 'Ananya R.', from: 'Bengaluru', date: 'October 2026', stars: 5, text: 'Felt like a boutique hotel with the warmth of a family home. The balcony mornings were the highlight.' },
  { name: 'Karthik & Meera', from: 'Chennai', date: 'September 2026', stars: 5, text: 'Spotless, quiet and thoughtfully designed. Check-in took two minutes and the host answered every message fast.' },
  { name: 'Imran S.', from: 'Mumbai', date: 'August 2026', stars: 4, text: 'We booked the entire house for a family weekend. Plenty of space, a proper kitchen, and safe parking.' },
  { name: 'Priya D.', from: 'Hyderabad', date: 'July 2026', stars: 5, text: 'The carved panels and warm lighting at dusk are even better in person. We are already planning a return.' },
  { name: 'Daniel W.', from: 'London', date: 'June 2026', stars: 5, text: 'Great Wi-Fi for remote work, calm neighbourhood, and the rooftop is a lovely place to end the day.' },
]
