import { motion } from 'framer-motion'

const Tile = ({ title, text, src, alt, className = '' }) => (
  <motion.figure whileHover={{ scale: 1.01 }} className={`group relative overflow-hidden rounded-[1.75rem] min-h-[260px] ${className}`}>
    <img
      src={src}
      alt={alt || title}
      loading="lazy"
      className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
    />
    <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent" />
    <figcaption className="relative flex h-full min-h-[260px] flex-col justify-end p-6">
      <h3 className="font-display text-2xl text-white">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-white/80">{text}</p>
    </figcaption>
  </motion.figure>
)

export default function Experience() {
  return (
    <section id="about" className="scroll-mt-20 bg-pine/30 py-24">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <h2 className="h-display text-5xl sm:text-7xl lg:text-8xl">More Than<br />Just a Stay</h2>
        <p className="mt-6 max-w-lg text-fog/75">
          ASN Home Stay is a family-run home built for slow mornings, easy evenings, and relaxed gatherings in comfort.
        </p>
        <div className="mt-14 grid gap-5 md:grid-cols-6">
          <Tile
            className="md:col-span-4 md:row-span-2 min-h-[420px]"
            title="Spacious Living Hall"
            text="Sunlit lounge with plush seating, balcony access and space for the whole family."
            src="/images/ASNHall.jpeg"
            alt="ASN Home Stay living hall with sofas and balcony door"
          />
          <Tile
            className="md:col-span-2"
            title="Distinctive Exterior"
            text="Terracotta cladding, carved jaali detail, balcony and rooftop pergola."
            src="/images/property.jpg"
            alt="ASN Home Stay building exterior"
          />
          <Tile
            className="md:col-span-2"
            title="Stocked Kitchen"
            text="Granite counter, gas stove, cookware and a full-height beverage fridge."
            src="/images/ASNKitchen.jpeg"
            alt="ASN Home Stay kitchen and refrigerator"
          />
          <Tile
            className="md:col-span-3"
            title="Master AC Bedroom"
            text="Warm wooden double bed, split air conditioning and blackout drapes."
            src="/images/ASNBed.jpeg"
            alt="Master bedroom at ASN Home Stay"
          />
          <Tile
            className="md:col-span-3"
            title="Guest AC Suite"
            text="Calm lighting, curved ceiling detail and fresh linen for restful nights."
            src="/images/ASNBed1.jpeg"
            alt="Second bedroom suite at ASN Home Stay"
          />
        </div>
      </div>
    </section>
  )
}
