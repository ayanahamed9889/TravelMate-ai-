import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import api from '../api/axios';

const cache = new Map();

async function fetchGallery(q, city, count = 6) {
  const key = `${q}|${city}|${count}`.toLowerCase();
  if (!cache.has(key)) {
    cache.set(key, api.get('/images/gallery', { params: { q, city: city || undefined, count } })
      .then((r) => r.data?.items || [])
      .catch(() => { cache.delete(key); return []; }));
  }
  return cache.get(key);
}

// Full-screen photo slider for a place: arrows / swipe / keyboard / thumbnails.
// `query` = place name, `city` = the destination it is in (leave empty when the place IS the destination).
export default function PhotoViewer({ query, city = '', title, firstUrl = null, onClose }) {
  const [items, setItems] = useState(firstUrl ? [{ url: firstUrl, credit: '' }] : []);
  const [loading, setLoading] = useState(true);
  const [i, setI] = useState(0);
  const [touchX, setTouchX] = useState(null);

  useEffect(() => {
    let off = false;
    (async () => {
      let list = await fetchGallery(query, city, 6);
      if (list.length < 4 && city) {                       // too few photos of the place -> add area photos
        const area = (await fetchGallery(city, '', 5)).map((x) => ({ ...x, area: true }));
        list = [...list, ...area.filter((a) => list.every((b) => b.url !== a.url))];
      }
      if (off) return;
      setItems((cur) => {
        const merged = [...(firstUrl ? [{ url: firstUrl, credit: '' }] : []), ...list.filter((x) => x.url !== firstUrl)];
        return merged.length ? merged.slice(0, 7) : cur;
      });
      setLoading(false);
    })();
    return () => { off = true; };
  }, [query, city, firstUrl]);

  const n = items.length;
  const go = useCallback((d) => setI((x) => (n ? (x + d + n) % n : 0)), [n]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [go, onClose]);

  const cur = items[i];

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-sm flex flex-col"
      role="dialog" aria-modal="true" aria-label={`Photos of ${title || query}`}
      onClick={(e) => { e.stopPropagation(); onClose(); }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between p-4 sm:p-6 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <h2 className="text-lg sm:text-2xl font-extrabold truncate">{title || query}</h2>
          {city && <p className="text-xs sm:text-sm text-slate-300 font-semibold truncate">{city}</p>}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {n > 0 && <span className="text-xs font-bold bg-white/10 rounded-full px-3 py-1.5">{i + 1} / {n}</span>}
          <button type="button" onClick={onClose} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center" aria-label="Close photos"><X size={20} /></button>
        </div>
      </div>

      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-2 sm:px-16"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX === null) return;
          const dx = e.changedTouches[0].clientX - touchX;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          setTouchX(null);
        }}
      >
        {cur ? (
          <AnimatePresence mode="wait">
            <motion.img
              key={cur.url}
              src={cur.url}
              alt={`${title || query} photo ${i + 1}`}
              referrerPolicy="no-referrer"
              initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="max-h-full max-w-full object-contain rounded-2xl shadow-float"
            />
          </AnimatePresence>
        ) : loading ? (
          <Loader2 className="w-10 h-10 animate-spin text-secondary" />
        ) : (
          <p className="text-slate-300 text-sm">No photos found for this place.</p>
        )}
        {loading && cur && <Loader2 className="absolute top-3 right-4 sm:right-20 w-5 h-5 animate-spin text-white/70" />}

        {n > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute left-2 sm:left-5 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center" aria-label="Previous photo"><ChevronLeft size={22} /></button>
            <button type="button" onClick={() => go(1)} className="absolute right-2 sm:right-5 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center" aria-label="Next photo"><ChevronRight size={22} /></button>
          </>
        )}
      </div>

      <div className="p-4 sm:p-6 text-center" onClick={(e) => e.stopPropagation()}>
        {cur && (cur.area || cur.credit) && (
          <p className="text-[11px] text-slate-400 mb-3 truncate">{cur.area ? `Area photo (${city}) · ` : ''}{cur.credit}</p>
        )}
        {n > 1 && (
          <div className="flex justify-center gap-2 overflow-x-auto no-scrollbar">
            {items.map((it, idx) => (
              <button key={it.url} type="button" onClick={() => setI(idx)} aria-label={`Show photo ${idx + 1}`}
                className={`w-16 h-12 sm:w-20 sm:h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${idx === i ? 'border-secondary scale-105' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                <img src={it.url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>,
    document.body
  );
}
