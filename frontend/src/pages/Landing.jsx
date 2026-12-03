import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Wallet, Map, Plane, Landmark, CloudSun, ArrowRight, Camera, Route, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import AnimatedBackground from '../components/ui/AnimatedBackground';
import CoverImage from '../components/ui/CoverImage';

const FEATURES = [
  { icon: Sparkles, title: 'AI itineraries', text: 'Day-by-day plans tailored to your budget, pace and interests.' },
  { icon: Landmark, title: 'Famous places first', text: "Every day is built around the destination's best-known sights, each with a real photo." },
  { icon: Wallet, title: 'Complete trip cost', text: 'Flights, stay, food, local travel and sightseeing - all in rupees, with budget advice.' },
  { icon: Map, title: 'Explore the world', text: 'Handpicked destinations from Ladakh to Paris to Bali, plus any city you type.' },
  { icon: CloudSun, title: 'Weather & maps', text: 'Live forecast and an interactive map for every trip.' },
  { icon: Plane, title: 'Hotels & flights', text: 'Search stays and flights in one place and export your plan as a PDF.' },
];

const DESTINATIONS = ['Bali', 'Jaipur', 'Paris', 'Goa', 'Dubai', 'Tokyo', 'Interlaken', 'Leh-Ladakh'];

const STEPS = [
  { icon: Route, title: 'Tell us where', text: 'Pick a destination, dates, travellers and budget.' },
  { icon: Sparkles, title: 'AI plans it', text: 'Get a full itinerary with famous places, costs and tips.' },
  { icon: Camera, title: 'Travel with confidence', text: 'See photos, weather, maps and a PDF to take along.' },
];

const STATS = [['70+', 'curated destinations'], ['₹', 'budgets & real costs'], ['100%', 'free to start']];

const fade = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.5 } };

export default function Landing() {
  const { user } = useAuth();
  const cta = user ? '/planner' : '/register';

  return (
    <div className="min-h-screen bg-surface text-slate-800">
      <section className="relative overflow-hidden bg-gradient-to-br from-primary via-indigo-900 to-slate-900 text-white">
        <AnimatedBackground variant="dark" particles={34} />

        <header className="relative z-10 flex items-center justify-between px-4 sm:px-10 py-5 max-w-7xl mx-auto">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="" className="w-9 h-9" />
            <span className="font-extrabold text-lg">TravelMate <span className="text-secondary">AI</span></span>
          </div>
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-200">
            <a href="#destinations" className="hover:text-white">Destinations</a>
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#how" className="hover:text-white">How it works</a>
          </nav>
          <div className="flex items-center gap-2">
            {!user && <Link to="/register" className="hidden sm:inline-flex text-sm font-bold px-4 py-2 rounded-xl bg-secondary hover:bg-orange-600 transition-colors">Get started</Link>}
            <Link to={user ? '/dashboard' : '/login'} className="text-sm font-semibold px-4 py-2 rounded-xl border border-white/30 hover:bg-white/10 transition-colors">
              {user ? 'Dashboard' : 'Sign In'}
            </Link>
          </div>
        </header>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-10 pt-10 pb-20 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 glass-dark px-4 py-1.5 text-xs font-bold mb-6"><Sparkles size={14} className="text-secondary" /> AI TRAVEL PLANNER</motion.div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-4xl sm:text-6xl font-extrabold leading-[1.08] mb-5">
              Plan your dream trip <span className="text-gradient">anywhere in the world</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-slate-300 text-lg mb-8 max-w-xl">
              AI-curated itineraries built around famous places, real photos, full trip costs in rupees and booking-ready plans for 70+ destinations and any city on Earth.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="flex flex-wrap gap-3">
              <Link to={cta} className="btn-primary px-7 py-3.5 text-base">{user ? 'Plan a Trip' : 'Get Started Free'} <ArrowRight size={18} /></Link>
              {!user && <Link to="/login" className="inline-flex items-center px-7 py-3.5 rounded-xl border border-white/30 hover:bg-white/10 font-semibold">Sign In</Link>}
            </motion.div>
            <div className="flex flex-wrap gap-8 mt-10">
              {STATS.map(([n, l]) => (
                <div key={l}><div className="text-3xl font-extrabold text-secondary">{n}</div><div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">{l}</div></div>
              ))}
            </div>
          </div>

          <div className="relative hidden lg:block h-[30rem]">
            {[
              { q: 'Santorini', cls: 'left-2 top-0 w-60 h-72', r: '-6deg', d: '0s' },
              { q: 'Kyoto', cls: 'right-0 top-12 w-56 h-64', r: '5deg', d: '-2s' },
              { q: 'Jaipur', cls: 'left-24 bottom-0 w-64 h-64', r: '3deg', d: '-4s' },
            ].map((c) => (
              <div key={c.q} className={`absolute ${c.cls} animate-floaty rounded-3xl overflow-hidden border-4 border-white/80 shadow-float`} style={{ '--r': c.r, animationDelay: c.d }}>
                <CoverImage lookup={{ q: c.q, kind: 'city' }} alt={c.q} seed={c.q} className="w-full h-full" showTag={false} />
                <span className="absolute bottom-3 left-3 bg-black/55 text-white text-xs font-bold px-3 py-1 rounded-full">{c.q}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="destinations" className="max-w-7xl mx-auto px-4 sm:px-10 py-20">
        <motion.div {...fade} className="text-center mb-10">
          <p className="text-xs font-extrabold tracking-widest text-secondary mb-2">POPULAR RIGHT NOW</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-primary">Where do you want to go?</h2>
        </motion.div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {DESTINATIONS.map((d, i) => (
            <motion.div key={d} {...fade} transition={{ duration: 0.45, delay: i * 0.05 }}>
              <Link to={cta} className="group relative block h-56 rounded-3xl overflow-hidden shadow-glass card-hover">
                <CoverImage lookup={{ q: d, kind: 'city' }} alt={d} seed={d} className="w-full h-full group-hover:scale-110 transition-transform duration-700" showTag={false} />
                <div className="absolute inset-0 bg-gradient-to-t from-primary/85 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
                  <span className="font-extrabold text-lg">{d}</span>
                  <span className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><ArrowRight size={16} /></span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      <section id="features" className="bg-white border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-10 py-20">
          <motion.div {...fade} className="text-center mb-12">
            <p className="text-xs font-extrabold tracking-widest text-secondary mb-2">EVERYTHING IN ONE PLACE</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-primary">A real AI trip planner</h2>
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f, i) => (
              <motion.div key={f.title} {...fade} transition={{ duration: 0.45, delay: i * 0.06 }} className="rounded-3xl border border-slate-100 bg-surface p-6 card-hover">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-secondary to-orange-600 text-white flex items-center justify-center mb-4 shadow-glow"><f.icon size={22} /></div>
                <h3 className="font-extrabold text-primary text-lg mb-1.5">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="max-w-7xl mx-auto px-4 sm:px-10 py-20">
        <motion.div {...fade} className="text-center mb-12">
          <p className="text-xs font-extrabold tracking-widest text-secondary mb-2">HOW IT WORKS</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-primary">From idea to itinerary in 3 steps</h2>
        </motion.div>
        <div className="grid md:grid-cols-3 gap-6">
          {STEPS.map((s, i) => (
            <motion.div key={s.title} {...fade} transition={{ duration: 0.45, delay: i * 0.1 }} className="relative text-center p-6">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary text-white flex items-center justify-center mb-4 relative">
                <s.icon size={26} />
                <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-secondary text-xs font-extrabold flex items-center justify-center">{i + 1}</span>
              </div>
              <h3 className="font-extrabold text-primary text-lg mb-1">{s.title}</h3>
              <p className="text-sm text-slate-600">{s.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="px-4 sm:px-10 pb-20">
        <div className="relative max-w-5xl mx-auto overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary via-indigo-900 to-slate-900 text-white text-center px-6 py-14 shadow-float">
          <AnimatedBackground variant="dark" particles={16} plane={false} />
          <div className="relative z-10">
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">Ready for your next adventure?</h2>
            <p className="text-slate-300 mb-7 max-w-lg mx-auto">Create a free account and get your first AI itinerary in under a minute.</p>
            <Link to={cta} className="btn-primary px-8 py-3.5 text-base">{user ? 'Plan a Trip' : 'Start Planning Free'} <ArrowRight size={18} /></Link>
            <p className="flex items-center justify-center gap-2 text-xs text-slate-300 mt-5"><CheckCircle2 size={14} className="text-emerald-400" /> No credit card needed</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} TravelMate AI · Photos from Wikipedia / Wikimedia Commons and Pexels
      </footer>
    </div>
  );
}
