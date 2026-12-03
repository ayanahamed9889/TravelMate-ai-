import { useId, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

// Password field with a show/hide toggle.
export default function PasswordInput({ label, error, className = '', id, ...props }) {
  const auto = useId();
  const inputId = id || auto;
  const [show, setShow] = useState(false);
  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="label">{label}</label>}
      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
        <input
          id={inputId}
          type={show ? 'text' : 'password'}
          aria-invalid={!!error}
          {...props}
          className={`field pl-10 pr-11 ${error ? 'border-red-400' : ''} ${className}`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-100"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

const LEVELS = [
  { label: 'Too short', bar: 'bg-red-400', text: 'text-red-500' },
  { label: 'Weak', bar: 'bg-red-400', text: 'text-red-500' },
  { label: 'Fair', bar: 'bg-amber-400', text: 'text-amber-600' },
  { label: 'Good', bar: 'bg-lime-500', text: 'text-lime-600' },
  { label: 'Strong', bar: 'bg-emerald-500', text: 'text-emerald-600' },
];

export function passwordScore(pw = '') {
  if (pw.length < 6) return 0;
  let score = 1;
  if (pw.length >= 10) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(pw)) score += 0.5;
  return Math.min(4, Math.floor(score));
}

export function PasswordStrength({ password }) {
  if (!password) return null;
  const score = passwordScore(password);
  const lvl = LEVELS[score];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full transition-colors ${score >= n ? lvl.bar : 'bg-slate-200'}`} />
        ))}
      </div>
      <p className={`text-[11px] font-semibold mt-1 ${lvl.text}`}>{lvl.label}{score < 3 ? ' · add capitals, numbers or symbols' : ''}</p>
    </div>
  );
}
