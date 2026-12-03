import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Mail, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import AuthShell from '../components/auth/AuthShell';
import PasswordInput from '../components/ui/PasswordInput';
import { getErrorMessage } from '../utils/errors';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(form.email.trim(), form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell
      title="Welcome back 👋"
      subtitle="Sign in to continue planning your trips"
      footer={<>New to TravelMate? <Link to="/register" className="text-secondary font-bold hover:underline">Create an account</Link></>}
    >
      {state?.message && (
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2.5 mb-4">
          <CheckCircle2 size={16} className="shrink-0" /> {state.message}
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="label">Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
            <input id="login-email" type="email" autoComplete="email" className="field pl-10" placeholder="you@example.com"
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
        </div>
        <PasswordInput label="Password" autoComplete="current-password" placeholder="Your password" value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        <div className="flex justify-end -mt-1">
          <Link to="/forgot-password" className="text-xs font-bold text-secondary hover:underline">Forgot password?</Link>
        </div>
        {error && <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in...</> : <>Sign In <ArrowRight size={16} /></>}
        </button>
      </form>
    </AuthShell>
  );
}
