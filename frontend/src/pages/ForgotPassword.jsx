import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Loader2, ArrowLeft, MailCheck, AlertTriangle, ArrowRight } from 'lucide-react';
import api from '../api/axios';
import AuthShell from '../components/auth/AuthShell';
import { getErrorMessage } from '../utils/errors';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async (e) => {
    e?.preventDefault();
    setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setResult(data);
      setCooldown(30);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send the reset link'));
    } finally { setLoading(false); }
  };

  // dev-mode link is absolute (FRONTEND_URL); open it inside this app
  const openDevLink = () => {
    try {
      const u = new URL(result.dev_reset_link);
      navigate(u.pathname + u.search);
    } catch { window.location.assign(result.dev_reset_link); }
  };

  return (
    <AuthShell
      title={result ? 'Check your inbox' : 'Forgot password?'}
      subtitle={result ? undefined : "Enter your account e-mail and we'll send you a link to set a new password."}
      footer={<Link to="/login" className="inline-flex items-center gap-1.5 text-secondary font-bold hover:underline"><ArrowLeft size={14} /> Back to sign in</Link>}
    >
      {!result ? (
        <form onSubmit={send} className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="label">Email</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
              <input id="fp-email" type="email" autoComplete="email" className="field pl-10" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending...</> : 'Send reset link'}
          </button>
        </form>
      ) : (
        <div className="space-y-4 -mt-3">
          <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-100 rounded-2xl p-4 text-sm text-emerald-800">
            <MailCheck className="w-5 h-5 shrink-0 mt-0.5" />
            <p>{result.message}{result.email_sent && ' Check your inbox (and the spam folder). The link works for 30 minutes.'}</p>
          </div>

          {result.dev_reset_link && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900 space-y-3">
              <p className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> <span><b>Developer mode:</b> e-mail (SMTP) is not set up on the server, so the reset link is shown here instead of being e-mailed.</span></p>
              <button type="button" onClick={openDevLink} className="btn-primary w-full">Open reset link <ArrowRight size={16} /></button>
            </div>
          )}

          <button type="button" onClick={send} disabled={loading || cooldown > 0} className="btn-secondary w-full">
            {cooldown > 0 ? `Send again in ${cooldown}s` : 'Send again'}
          </button>
        </div>
      )}
    </AuthShell>
  );
}
