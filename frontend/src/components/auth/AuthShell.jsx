import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Wallet, Globe2, MapPinned } from 'lucide-react';
import AnimatedBackground from '../ui/AnimatedBackground';
import { lookupImage } from '../../utils/imageLookup';

// Real destination photos (Wikipedia / Pexels via /api/images) shown on the left side.
const SLIDES = [
  { q: 'Santorini', label: 'Santorini, Greece' },
  { q: 'Jaipur', label: 'Jaipur, India' },
  { q: 'Kyoto', label: 'Kyoto, Japan' },
  { q: 'Bali', label: 'Bali, Indonesia' },
  { q: 'Paris', label: 'Paris, France' },
];

const PERKS = [
  { icon: Sparkles, text: 'AI day-by-day itineraries with famous places' },
  { icon: Wallet, text: 'Full trip cost in ₹ - flights, stay, food & travel' },
  { icon: Globe2, text: '70+ curated destinations and any city on Earth' },
];

function PhotoPanel() {
  const [urls, setUrls] = useState({});
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    let off = false;
    SLIDES.forEach((s) => lookupImage({ q: s.q, kind: 'city' }).then((r) => { if (!off && r?.url) setUrls((u) => ({ ...u, [s.q]: r.url })); }));
    return () => { off = true; };
  }, []);

  const ready = SLIDES.filter((s) => urls[s.q]);
  useEffect(() => {
    if (ready.length < 2) return undefined;
    const t = setInterval(() => setIdx((i) => i + 1), 6000);
    return () => clearInterval(t);
  }, [ready.length]);

  const current = ready.length ? ready[idx % ready.length] : null;

  return (
    <div className="hidden lg:flex relative overflow-hidden bg-gradient-to-br from-primary via-indigo-900 to-slate-900 text-white flex-col justify-between p-10 xl:p-14">
      <AnimatePresence mode="sync">
        {current && (
          <motion.div key={current.q} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}>
            <img src={urls[current.q]} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover animate-kenburns" />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/55 to-primary/30" aria-hidden="true" />
      <AnimatedBackground variant="dark" particles={18} className="opacity-70" />

      <Link to="/" className="relative z-10 flex items-center gap-2.5 w-fit">
        <img src="/logo.svg" alt="" className="w-10 h-10" />
        <span className="font-extrabold text-xl tracking-tight">TravelMate <span className="text-secondary">AI</span></span>
      </Link>

      <div className="relative z-10 max-w-md">
        <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="text-4xl xl:text-5xl font-extrabold leading-tight mb-4">
          Your next trip, <span className="text-gradient">planned in minutes.</span>
        </motion.h2>
        <ul className="space-y-3 mb-8">
          {PERKS.map((p, i) => (
            <motion.li key={p.text} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.12 }} className="flex items-center gap-3 text-sm font-medium text-slate-100">
              <span className="w-9 h-9 rounded-xl glass-dark flex items-center justify-center text-secondary shrink-0"><p.icon size={18} /></span>
              {p.text}
            </motion.li>
          ))}
        </ul>
        {current && (
          <div className="inline-flex items-center gap-2 glass-dark px-4 py-2 text-xs font-bold">
            <MapPinned size={14} className="text-secondary" /> {current.label}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surface">
      <PhotoPanel />
      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8 overflow-hidden">
        <AnimatedBackground variant="light" particles={14} plane={false} />
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="relative z-10 w-full max-w-md">
          <Link to="/" className="lg:hidden flex items-center gap-2 mb-6 w-fit">
            <img src="/logo.svg" alt="" className="w-9 h-9" />
            <span className="font-extrabold text-primary text-lg">TravelMate <span className="text-secondary">AI</span></span>
          </Link>
          <div className="glass-auth p-6 sm:p-9">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-primary tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-slate-500 mt-1.5 mb-6">{subtitle}</p>}
            {children}
          </div>
          {footer && <div className="text-sm text-center text-slate-600 mt-5">{footer}</div>}
        </motion.div>
      </div>
    </div>
  );
}
