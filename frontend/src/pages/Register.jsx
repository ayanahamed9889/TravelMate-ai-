import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, User, Loader2, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import AuthShell from '../components/auth/AuthShell';
import PasswordInput, { PasswordStrength } from '../components/ui/PasswordInput';
import { getErrorMessage } from '../utils/errors';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    setLoading(true);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed'));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell
      title="Create your account ✨"
      subtitle="Free forever - start planning smarter journeys"
      footer={<>Already registered? <Link to="/login" className="text-secondary font-bold hover:underline">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="reg-name" className="label">Full name</label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
            <input id="reg-name" autoComplete="name" className="field pl-10" placeholder="Your name" maxLength={120} value={form.name} onChange={set('name')} required />
          </div>
        </div>
        <div>
          <label htmlFor="reg-email" className="label">Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
            <input id="reg-email" type="email" autoComplete="email" className="field pl-10" placeholder="you@example.com" value={form.email} onChange={set('email')} required />
          </div>
        </div>
        <div>
          <PasswordInput label="Password" autoComplete="new-password" minLength={6} maxLength={72} placeholder="At least 6 characters" value={form.password} onChange={set('password')} required />
          <PasswordStrength password={form.password} />
        </div>
        <PasswordInput label="Confirm password" autoComplete="new-password" maxLength={72} placeholder="Type it again" value={form.confirm} onChange={set('confirm')}
          error={form.confirm && form.confirm !== form.password ? 'Passwords do not match' : ''} required />
        {error && <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account...</> : <>Create Account <ArrowRight size={16} /></>}
        </button>
      </form>
    </AuthShell>
  );
}
