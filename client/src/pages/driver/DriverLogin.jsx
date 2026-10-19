import { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useDriverAuth } from '../../context/DriverAuthContext.jsx';
import AuthLayout, { PasswordField } from '../../components/Layout/AuthLayout.jsx';

export default function DriverLogin() {
  const { driver, signIn, loading } = useDriverAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (driver) {
      const from = location.state?.from || '/driver';
      navigate(from, { replace: true });
    }
  }, [driver, location, navigate]);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await signIn(email, password);
      // nawigacja przez useEffect powyżej
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Błąd logowania');
    }
  }

  return (
    <AuthLayout
      title="Panel kierowcy"
      subtitle="Zaloguj się, żeby zobaczyć swoje trasy i odhaczać przystanki."
      footer={
        <p>
          Jesteś administratorem?{' '}
          <Link to="/login" className="link font-bold">Panel dyspozytora</Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="drv-email">Email</label>
          <input
            id="drv-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input min-h-[48px]"
          />
        </div>
        <div>
          <label className="label" htmlFor="drv-password">Hasło</label>
          <PasswordField
            id="drv-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}
        <button type="submit" disabled={loading} className="btn btn-primary w-full min-h-[52px] text-base">
          {loading && <Loader2 size={18} className="animate-spin" />}
          {loading ? 'Logowanie…' : 'Zaloguj jako kierowca'}
        </button>
      </form>
    </AuthLayout>
  );
}
