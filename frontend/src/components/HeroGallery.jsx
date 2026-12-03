import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../api/axios';

// Full-bleed banner slideshow of real photos of the destination (/api/images/gallery).
// Falls back to a single photo (or nothing, leaving the plain gradient) when none are found.
export default function HeroGallery({ destination, fallback }) {
  const [items, setItems] = useState([]);
  const [i, setI] = useState(0);

  useEffect(() => {
    let off = false;
    setItems([]); setI(0);
    api.get('/images/gallery', { params: { q: destination, count: 5 } })
      .then((r) => { if (!off) setItems(r.data?.items || []); })
      .catch(() => {});
    return () => { off = true; };
  }, [destination]);

  const slides = items.length ? items : (fallback ? [{ url: fallback, credit: '' }] : []);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [slides.length]);

  if (!slides.length) return null;
  const cur = slides[i % slides.length];
  const go = (d) => setI((x) => (x + d + slides.length) % slides.length);

  return (
    <>
      <AnimatePresence mode="sync">
        <motion.img
          key={cur.url}
          src={cur.url}
          alt={`${destination} photo`}
          referrerPolicy="no-referrer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1 }}
          className="absolute inset-0 w-full h-full object-cover animate-kenburns"
        />
      </AnimatePresence>
      {slides.length > 1 && (
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <button type="button" onClick={() => go(-1)} className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center backdrop-blur" aria-label="Previous photo"><ChevronLeft size={16} /></button>
          <div className="flex gap-1.5">
            {slides.map((s, n) => (
              <button key={s.url} type="button" onClick={() => setI(n)} aria-label={`Photo ${n + 1}`} className={`h-1.5 rounded-full transition-all ${n === i % slides.length ? 'w-6 bg-secondary' : 'w-1.5 bg-white/60'}`} />
            ))}
          </div>
          <button type="button" onClick={() => go(1)} className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center backdrop-blur" aria-label="Next photo"><ChevronRight size={16} /></button>
        </div>
      )}
      {cur.credit && <span className="absolute bottom-2 right-3 z-20 text-[9px] text-white/70 max-w-[60%] truncate">{cur.credit}</span>}
    </>
  );
}
