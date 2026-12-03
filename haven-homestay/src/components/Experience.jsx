import { motion } from 'framer-motion'
const Tile = ({ title, text, size, pos, className = '' }) => (
  <motion.figure whileHover={{ scale: 1.01 }} className={`group relative overflow-hidden rounded-[1.75rem] min-h-[260px] ${className}`}>
    <div role="img" aria-label={title} className="absolute inset-0 transition duration-700 group-hover:scale-105" style={{ backgroundImage: 'url(/images/property.jpg)', backgroundSize: size, backgroundPosition: pos }} />
    <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
    <figcaption className="absolute bottom-0 p-6"><h3 className="font-display text-2xl text-white">{title}</h3><p className="mt-1 max-w-xs text-sm text-white/75">{text}</p></figcaption>
  </motion.figure>)
export default function Experience() {
  return (
    <section id="about" className="scroll-mt-20 bg-pine/30 py-24">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <h2 className="h-display text-5xl sm:text-7xl lg:text-8xl">More Than<br />Just a Stay</h2>
        <p className="mt-6 max-w-lg text-fog/70">Haven House is a family-run home built for slow mornings, easy evenings and time together. Every corner is designed around calm.</p>
        <div className="mt-14 grid gap-5 md:grid-cols-6">
          <Tile className="md:col-span-4 md:row-span-2 min-h-[420px]" title="Beautiful architecture" text="Terracotta cladding, a carved jaali panel and floor-to-ceiling glass." size="190%" pos="25% 25%" />
          <Tile className="md:col-span-2" title="Relaxing spaces" text="A shaded balcony for tea and long conversations." size="300%" pos="70% 45%" />
          <Tile className="md:col-span-2" title="Peaceful surroundings" text="Quiet street, tree-lined and unhurried." size="200%" pos="100% 60%" />
          <Tile className="md:col-span-3" title="Comfortable rooms" text="Soft linen, blackout curtains and warm light." size="250%" pos="55% 30%" />
          <Tile className="md:col-span-3" title="Family-friendly" text="Safe parking, a full kitchen and room for everyone." size="230%" pos="85% 90%" />
        </div>
      </div>
    </section>
  )
}
