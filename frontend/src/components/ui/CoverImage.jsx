import { useEffect, useState } from 'react';
import { MapPin, Images } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { useImage } from '../../hooks/useImage';
import PhotoViewer from '../PhotoViewer';

// Literal class names so Tailwind keeps them
const GRADIENTS = [
  'from-primary to-indigo-500',
  'from-secondary to-amber-400',
  'from-indigo-800 to-secondary',
  'from-slate-800 to-indigo-600',
  'from-orange-500 to-rose-500',
];

const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

// Shows `src` if given, otherwise looks a photo up from `lookup` ({q, kind, exclude, city}).
// If that finds nothing, `fallbackLookup` (e.g. the destination's banner photo) is used, so a card
// is never empty. A gradient is drawn only while loading or when no photo exists at all.
// `gallery` ({q, city, title}) makes the picture clickable: it opens a slider with 4-6 photos of that place.
// `children` are drawn on top of the picture (use absolute positioning for overlays).
export default function CoverImage({ src, lookup, fallbackLookup, alt = '', seed = '', icon: Icon = MapPin, className = '', showTag = true, gallery = null, children }) {
  const found = useImage(lookup, !src && !!lookup);
  const needFallback = !src && !!fallbackLookup && !found.loading && !found.url;
  const area = useImage(fallbackLookup, needFallback);
  const url = src || found.url || (needFallback ? area.url : null);
  const generic = !src && (found.url ? found.generic : !!area.url);
  const credit = found.url ? found.credit : area.credit;
  const loading = found.loading || (needFallback && area.loading);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setFailed(false), [url]);

  if (!url || failed) {
    const g = GRADIENTS[hash(seed || alt) % GRADIENTS.length];
    return (
      <div role="img" aria-label={alt} className={`relative bg-gradient-to-br ${g} flex items-center justify-center ${loading ? 'animate-pulse' : ''} ${className}`}>
        <Icon className="w-9 h-9 text-white/80" />
        {children}
      </div>
    );
  }
  const clickable = !!gallery?.q;
  const openViewer = (e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); };
  return (
    <div
      className={`relative overflow-hidden ${clickable ? 'cursor-zoom-in' : ''} ${className}`}
      title={clickable ? `Click to see more photos of ${gallery.title || gallery.q}` : (credit || undefined)}
      {...(clickable ? { role: 'button', tabIndex: 0, onClick: openViewer, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') openViewer(e); } } : {})}
    >
      <img src={url} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="w-full h-full object-cover" />
      {showTag && generic && (
        <span className="absolute bottom-2 left-2 text-[9px] font-bold uppercase tracking-wider bg-black/55 text-white px-2 py-0.5 rounded-full">Area photo</span>
      )}
      {clickable && (
        <span className="absolute z-10 bottom-2 right-2 inline-flex items-center gap-1 bg-black/55 hover:bg-black/75 text-white text-[10px] font-bold px-2 py-1 rounded-full backdrop-blur">
          <Images className="w-3 h-3" /> Photos
        </span>
      )}
      {children}
      <AnimatePresence>
        {open && <PhotoViewer key="viewer" query={gallery.q} city={gallery.city || ''} title={gallery.title} firstUrl={generic ? null : url} onClose={() => setOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}
