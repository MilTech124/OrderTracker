import { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Truck } from 'lucide-react';
import { useDriverAuth } from '../../context/DriverAuthContext.jsx';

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
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="card p-8 w-full max-w-md">
        <div className="flex items-center gap-3 mb-4">
          <span className="grid place-items-center w-11 h-11 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow">
            <Truck size={20} />
          </span>
          <div>
            <h1 className="text-2xl font-bold leading-tight">Panel kierowcy</h1>
            <p className="text-sm text-slate-500">Order Tracker</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">Hasło</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
            />
          </div>
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
              {error}
            </div>
          )}
          <button type="submit" disabled={loading} className="btn btn-primary w-full justify-center">
            {loading ? 'Logowanie...' : 'Zaloguj jako kierowca'}
          </button>
        </form>

        <p className="text-sm text-slate-600 mt-4 text-center">
          Jesteś administratorem?{' '}
          <Link to="/login" className="text-brand-600 hover:underline">
            Panel admina
          </Link>
        </p>
      </div>
    </div>
  );
}
