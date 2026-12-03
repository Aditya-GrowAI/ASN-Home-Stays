import { Wifi, Snowflake, Car, BedDouble, Sofa, CookingPot, Headset } from 'lucide-react'
const ITEMS = [[Wifi, 'Free Wi-Fi', 'Fibre broadband for work and streaming.'], [Snowflake, 'Air Conditioning', 'Quiet split units in every bedroom.'], [Car, 'Parking', 'Covered parking for two cars.'], [BedDouble, 'Comfortable Bedrooms', 'Premium mattresses and blackout curtains.'], [Sofa, 'Spacious Living Area', 'Open lounge with natural light.'], [CookingPot, 'Kitchen Access', 'Stocked with cookware and a fridge.'], [Headset, '24/7 Support', 'Call or message the host any time.']]
export default function Amenities() {
  return (
    <section id="amenities" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-24 lg:px-8">
      <h2 className="h-display text-4xl sm:text-5xl">Everything you need, nothing you don’t</h2>
      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map(([I, t, d]) => (
          <li key={t} className="group rounded-3xl border border-white/10 bg-white/5 p-6 transition duration-300 hover:-translate-y-1 hover:border-amber/50 hover:bg-white/10">
            <I className="text-amber transition group-hover:scale-110" size={28} strokeWidth={1.5} />
            <h3 className="mt-5 font-display text-xl text-white">{t}</h3><p className="mt-1 text-sm text-fog/65">{d}</p>
          </li>))}
      </ul>
    </section>
  )
}
