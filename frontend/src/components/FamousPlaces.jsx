import { Landmark, Star } from 'lucide-react';
import CoverImage from './ui/CoverImage';

// "Must-see" strip: the destination's most-viewed landmarks, each with a real photo.
export default function FamousPlaces({ places = [], destination = '' }) {
  if (!places.length) return null;
  return (
    <section className="glass-panel p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-extrabold text-primary flex items-center gap-2"><Star className="w-4 h-4 text-secondary fill-secondary" /> Famous places in {destination}</h3>
        <span className="text-[11px] font-semibold text-slate-400">Most visited first</span>
      </div>
      <div className="flex gap-4 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1 snap-x">
        {places.map((p, i) => (
          <article key={p.id || p.name} className="snap-start shrink-0 w-44 group">
            <div className="relative h-32 rounded-2xl overflow-hidden shadow-glass">
              <CoverImage lookup={{ q: p.name, kind: 'place', exclude: destination }} gallery={{ q: p.name, city: destination, title: p.name }} alt={p.name} seed={p.name} icon={Landmark} className="w-full h-full group-hover:scale-110 transition-transform duration-500" showTag={false} />
              <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-secondary text-white text-[11px] font-extrabold flex items-center justify-center shadow">{i + 1}</span>
            </div>
            <h4 className="text-sm font-extrabold text-primary mt-2 leading-snug line-clamp-2">{p.name}</h4>
            {(p.description || p.category) && <p className="text-[11px] font-medium text-slate-500 line-clamp-1">{p.description || p.category}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
