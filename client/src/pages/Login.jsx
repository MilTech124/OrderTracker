import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout, { PasswordField } from '../components/Layout/AuthLayout.jsx';

export default function Login() {
  const { user, signIn, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Gdy user pojawi się w kontekście (po udanym logowaniu) → nawiguj
  useEffect(() => {
    if (user) {
      const from = location.state?.from || (user.role === 'admin' ? '/admin' : '/');
      navigate(from, { replace: true });
    }
  }, [user]);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await signIn(email, password);
      // nawigacja obsługiwana przez useEffect powyżej
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Błąd logowania';
      setError(msg);
    }
  }

  return (
    <AuthLayout
      title="Zaloguj się"
      subtitle="Panel dyspozytora: zamówienia, trasy i kierowcy."
      footer={
        <>
          <p>
            Nie masz konta?{' '}
            <Link to="/register" className="link font-bold">Zarejestruj się</Link>
          </p>
          <p>
            Jesteś kierowcą?{' '}
            <Link to="/driver/login" className="link font-bold">Wejdź do panelu kierowcy</Link>
          </p>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="login-password">Hasło</label>
          <PasswordField
            id="login-password"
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
        <button type="submit" disabled={loading} className="btn btn-primary w-full min-h-[46px] text-[15px]">
          {loading && <Loader2 size={17} className="animate-spin" />}
          {loading ? 'Logowanie…' : 'Zaloguj'}
        </button>
      </form>
    </AuthLayout>
  );
}
