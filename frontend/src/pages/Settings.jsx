import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../api/axios';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import PasswordInput, { PasswordStrength } from '../components/ui/PasswordInput';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/errors';

function Status({ label, on, onText, offText }) {
  return (
    <div className="flex items-center justify-between py-2.5 text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${on ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{on ? onText : offText}</span>
    </div>
  );
}

export default function Settings() {
  const { user, updateUser, logout } = useAuth();
  const { addToast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [health, setHealth] = useState(null);
  const [aiTest, setAiTest] = useState(null);
  const [testing, setTesting] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.next.length < 6) { addToast('New password must be at least 6 characters', 'error'); return; }
    if (pw.next !== pw.confirm) { addToast('New passwords do not match', 'error'); return; }
    setPwSaving(true);
    try {
      await api.post('/auth/change-password', { current_password: pw.current, new_password: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      addToast('Password changed');
    } catch (err) { addToast(getErrorMessage(err, 'Could not change the password'), 'error'); }
    finally { setPwSaving(false); }
  };

  useEffect(() => { api.get('/health').then((r) => setHealth(r.data)).catch(() => setHealth(false)); }, []);

  const testAi = async () => {
    setTesting(true); setAiTest(null);
    try { setAiTest((await api.get('/health/ai', { timeout: 120000 })).data); }
    catch (err) { setAiTest({ ok: false, error: getErrorMessage(err) }); }
    finally { setTesting(false); }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) { addToast('Name cannot be empty', 'error'); return; }
    setSaving(true);
    try {
      const { data } = await api.put('/auth/me', { name: name.trim() });
      updateUser(data);
      addToast('Settings saved');
    } catch (err) { addToast(getErrorMessage(err, 'Save failed'), 'error'); }
    finally { setSaving(false); }
  };

  return (
    <div className="page max-w-[720px] space-y-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Settings</h1>

      <form onSubmit={save} className="glass-panel p-5 sm:p-6 space-y-4">
        <h2 className="font-bold text-slate-900">Profile</h2>
        <Input label="Name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" value={user?.email || ''} readOnly disabled title="Email cannot be changed" />
        <p className="text-xs text-slate-500">All prices in TravelMate are shown in Indian Rupees (₹ INR), converted from local prices at approximate rates.</p>
        <div className="flex gap-3 flex-wrap">
          <Button type="submit" variant="primary" disabled={saving || name.trim() === (user?.name || '')}>{saving ? 'Saving...' : 'Save Changes'}</Button>
          <Button variant="secondary" onClick={logout}>Log out</Button>
        </div>
      </form>

      <form onSubmit={changePassword} className="glass-panel p-5 sm:p-6 space-y-4">
        <h2 className="font-bold text-slate-900">Change password</h2>
        <PasswordInput label="Current password" autoComplete="current-password" maxLength={72} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
        <div>
          <PasswordInput label="New password" autoComplete="new-password" minLength={6} maxLength={72} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
          <PasswordStrength password={pw.next} />
        </div>
        <PasswordInput label="Confirm new password" autoComplete="new-password" maxLength={72} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
          error={pw.confirm && pw.confirm !== pw.next ? 'Passwords do not match' : ''} required />
        <Button type="submit" variant="primary" disabled={pwSaving}>{pwSaving ? 'Saving...' : 'Update password'}</Button>
      </form>

      <div className="glass-panel p-5 sm:p-6">
        <h2 className="font-bold text-slate-900 mb-1">Data sources</h2>
        <p className="text-xs text-slate-500 mb-2">What is live and what is sample data in this installation.</p>
        {health === null ? <p className="text-sm text-slate-400">Checking…</p> : health === false ? (
          <p className="text-sm text-red-600">Cannot reach the backend. Is it running?</p>
        ) : (
          <div className="divide-y divide-slate-100">
            <Status label="AI itineraries & chat" on={!health.demo_mode} onText="Gemini (live)" offText="Demo mode" />
            <Status label="Hotels" on={health.geoapify} onText="Live listings" offText="Sample hotels" />
            <Status label="Restaurants" on={health.foursquare} onText="Foursquare" offText="OpenStreetMap" />
            <Status label="Flights" on={false} onText="" offText="Sample fares" />
            <Status label="Banner & hotel photos" on={health.pexels} onText="Pexels + Wikipedia" offText="Wikipedia / Commons" />
            <Status label="Backup AI (Groq)" on={health.groq} onText="Groq key set" offText="Not set (optional)" />
            <Status label="Famous places" on={health.opentripmap} onText="OpenTripMap" offText="Wikipedia (most viewed)" />
            <Status label="Password-reset e-mail" on={health.smtp} onText="SMTP connected" offText="Dev mode (link shown on screen)" />
            <Status label="Weather" on onText="Open-Meteo (live)" offText="" />
          </div>
        )}
        <div className="mt-4 pt-4 border-t border-slate-100">
          <Button variant="secondary" onClick={testAi} disabled={testing}>{testing ? 'Testing…' : 'Test Gemini connection'}</Button>
          {aiTest && (
            <p role="status" className={`mt-3 text-sm rounded-lg px-3 py-2 break-words ${aiTest.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
              {aiTest.ok ? `Working ✔ ${aiTest.provider || 'AI'} · model: ${aiTest.model}${aiTest.note ? ` — ${aiTest.note}` : ''}` : `Failed: ${aiTest.error}${aiTest.groq?.error && aiTest.groq.error !== aiTest.error ? ` | Groq: ${aiTest.groq.error}` : ''}`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
