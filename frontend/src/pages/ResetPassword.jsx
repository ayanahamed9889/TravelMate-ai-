import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import api from '../api/axios';
import AuthShell from '../components/auth/AuthShell';
import PasswordInput, { PasswordStrength } from '../components/ui/PasswordInput';
import { getErrorMessage } from '../utils/errors';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [status, setStatus] = useState('checking'); // checking | valid | invalid
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) { setStatus('invalid'); return undefined; }
    let off = false;
    api.get('/auth/reset-password/check', { params: { token } })
      .then((r) => !off && setStatus(r.data.valid ? 'valid' : 'invalid'))
      .catch(() => !off && setStatus('invalid'));
    return () => { off = true; };
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password: form.password });
      navigate('/login', { replace: true, state: { message: 'Password updated! Sign in with your new password.' } });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not reset the password'));
    } finally { setLoading(false); }
  };

  if (status === 'checking') {
    return (
      <AuthShell title="Checking your link..." >
        <div className="flex justify-center py-6"><Loader2 className="w-8 h-8 animate-spin text-secondary" /></div>
      </AuthShell>
    );
  }

  if (status === 'invalid') {
    return (
      <AuthShell title="Link expired" footer={<Link to="/login" className="text-secondary font-bold hover:underline">Back to sign in</Link>}>
        <div className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-2xl p-4 text-sm text-red-700 mb-5">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <p>This reset link is invalid, already used, or has expired. Reset links work for 30 minutes and only once.</p>
        </div>
        <Link to="/forgot-password" className="btn-primary w-full">Get a new link</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password you haven't used before."
      footer={<Link to="/login" className="text-secondary font-bold hover:underline">Back to sign in</Link>}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <PasswordInput label="New password" autoComplete="new-password" minLength={6} maxLength={72} value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <PasswordStrength password={form.password} />
        </div>
        <PasswordInput label="Confirm new password" autoComplete="new-password" maxLength={72} value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          error={form.confirm && form.confirm !== form.password ? 'Passwords do not match' : ''} required />
        {error && <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}
