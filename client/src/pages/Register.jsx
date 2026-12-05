import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout, { PasswordField } from '../components/Layout/AuthLayout.jsx';
import { TERMS_VERSION } from '../lib/legal.js';

export default function Register() {
  const { user, signUp, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', fullName: '' });
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);

  // Gdy user pojawi się w kontekście (po udanej rejestracji) → nawiguj
  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/admin' : '/', { replace: true });
    }
  }, [user]);

  function update(k) {
    return (e) => setForm({ ...form, [k]: e.target.value });
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await signUp(form.email, form.password, form.fullName, accepted ? TERMS_VERSION : null);
      // nawigacja obsługiwana przez useEffect powyżej
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Błąd rejestracji';
      setError(msg);
    }
  }

  return (
    <AuthLayout
      title="Załóż konto"
      subtitle="Konto użytkownika: dodawanie i śledzenie własnych zamówień."
      footer={
        <p>
          Masz już konto?{' '}
          <Link to="/login" className="link font-bold">Zaloguj się</Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="reg-name">Imię i nazwisko</label>
          <input
            id="reg-name"
            autoComplete="name"
            value={form.fullName}
            onChange={update('fullName')}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={update('email')}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="reg-password">Hasło (min. 6 znaków)</label>
          <PasswordField
            id="reg-password"
            minLength={6}
            autoComplete="new-password"
            value={form.password}
            onChange={update('password')}
          />
        </div>
        <label className="flex items-start gap-3 text-sm leading-snug text-slate-600">
          <input
            type="checkbox"
            required
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0"
          />
          <span>
            Akceptuję <Link to="/regulamin" target="_blank" className="link font-bold">regulamin</Link> wraz z umową
            powierzenia danych i oświadczam, że działam w celu zawodowym (jako firma lub w jej imieniu). Wiem, że dostaję
            dostęp do usługi, a nie program ani prawa do niego. Informacje o danych:{' '}
            <Link to="/polityka-prywatnosci" target="_blank" className="link font-bold">polityka prywatności</Link>.
          </span>
        </label>
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}
        <button type="submit" disabled={loading} className="btn btn-primary w-full min-h-[46px] text-[15px]">
          {loading && <Loader2 size={17} className="animate-spin" />}
          {loading ? 'Tworzenie konta…' : 'Zarejestruj'}
        </button>
      </form>
    </AuthLayout>
  );
}
