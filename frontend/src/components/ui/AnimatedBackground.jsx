import { useMemo } from 'react';
import { Plane } from 'lucide-react';

// Decorative animated background: drifting colour blobs, twinkling dots and a plane crossing the sky.
// Pure CSS animations (see tailwind.config.js), so it is light on the CPU and respects reduced-motion.
export default function AnimatedBackground({ variant = 'dark', className = '', particles = 26, plane = true }) {
  const dark = variant === 'dark';
  const dots = useMemo(
    () => Array.from({ length: particles }, (_, i) => ({
      id: i,
      left: Math.round(Math.random() * 100),
      top: Math.round(Math.random() * 100),
      size: 2 + Math.round(Math.random() * 3),
      delay: (Math.random() * 6).toFixed(1),
      dur: (3 + Math.random() * 5).toFixed(1),
    })),
    [particles]
  );

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`} aria-hidden="true">
      <div className={`absolute inset-0 ${dark ? 'aurora-dot' : 'aurora-dot-light'}`} />

      <div className={`absolute -top-24 -left-20 w-[26rem] h-[26rem] rounded-full blur-3xl animate-blob ${dark ? 'bg-secondary/30' : 'bg-secondary/20'}`} />
      <div className={`absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full blur-3xl animate-blob ${dark ? 'bg-indigo-500/30' : 'bg-indigo-300/30'}`} style={{ animationDelay: '-6s' }} />
      <div className={`absolute -bottom-32 left-1/4 w-[24rem] h-[24rem] rounded-full blur-3xl animate-blob ${dark ? 'bg-pink-500/20' : 'bg-pink-300/25'}`} style={{ animationDelay: '-12s' }} />

      {dots.map((d) => (
        <span
          key={d.id}
          className={`absolute rounded-full animate-twinkle ${dark ? 'bg-white' : 'bg-primary/40'}`}
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }}
        />
      ))}

      {plane && (
        <div className="absolute left-0 top-[18%] animate-fly" style={{ animationDelay: '-4s' }}>
          <Plane className={`w-7 h-7 rotate-45 ${dark ? 'text-white/70' : 'text-secondary/60'}`} />
          <div className={`absolute top-1/2 right-full h-px w-40 bg-gradient-to-l ${dark ? 'from-white/40' : 'from-secondary/40'} to-transparent`} />
        </div>
      )}
    </div>
  );
}
