import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { useDriverAuth } from './context/DriverAuthContext.jsx';
import { TrackingProvider } from './context/TrackingContext.jsx';
import AppShell from './components/Layout/AppShell.jsx';
import ProtectedRoute from './components/Layout/ProtectedRoute.jsx';
import DriverProtectedRoute from './components/Layout/DriverProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import UserDashboard from './pages/UserDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminRoutes from './pages/AdminRoutes.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import AdminVehicles from './pages/AdminVehicles.jsx';
import AdminDrivers from './pages/AdminDrivers.jsx';
import AdminPlannedRoutes from './pages/AdminPlannedRoutes.jsx';
import SuperAdminDashboard from './pages/SuperAdminDashboard.jsx';
import Settings from './pages/Settings.jsx';
import DriverLogin from './pages/driver/DriverLogin.jsx';
import DriverDashboard from './pages/driver/DriverDashboard.jsx';
import DriverActiveRoute from './pages/driver/DriverActiveRoute.jsx';
import IntegrationPage from './pages/IntegrationPage.jsx';
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import Terms from './pages/Terms.jsx';
import Landing from './pages/Landing.jsx';

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'superadmin') return <Navigate to="/superadmin" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <UserDashboard />;
}

export default function App() {
  const { user } = useAuth();
  const { driver } = useDriverAuth();
  const location = useLocation();
  // Strony kierowcy renderują własny pełnoekranowy layout (bez adminowego Navbar).
  const isDriverArea = location.pathname.startsWith('/driver');

  // Zainstalowana aplikacja otwiera się na „/” (start_url) — kierowca (zalogowany tylko w panelu
  // kierowcy) ma trafić do swoich tras, a nie na logowanie dyspozytora.
  if (!isDriverArea && !user && driver && location.pathname === '/') {
    return <Navigate to="/driver" replace />;
  }

  if (isDriverArea) {
    // Śledzenie GPS żyje na poziomie całego obszaru kierowcy, więc przetrwa przejścia między stronami.
    return (
      <TrackingProvider>
        <Routes>
          <Route path="/driver/login" element={<DriverLogin />} />
          <Route
            path="/driver"
            element={
              <DriverProtectedRoute>
                <DriverDashboard />
              </DriverProtectedRoute>
            }
          />
          <Route
            path="/driver/route/:id"
            element={
              <DriverProtectedRoute>
                <DriverActiveRoute />
              </DriverProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/driver" replace />} />
        </Routes>
      </TrackingProvider>
    );
  }

  return (
    <AppShell>
        <Routes>
          {/* Publiczna strona z instrukcją integracji API — bez logowania */}
          <Route path="/integracja" element={<IntegrationPage />} />
          <Route path="/polityka-prywatnosci" element={<PrivacyPolicy />} />
          <Route path="/regulamin" element={<Terms />} />

          <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />

          {/* Strona główna: niezalogowani widzą stronę produktu, zalogowani trafiają do panelu wg roli */}
          <Route
            path="/"
            element={
              user ? (
                <ProtectedRoute>
                  <HomeRedirect />
                </ProtectedRoute>
              ) : (
                <Landing />
              )
            }
          />

          {/* Super Admin */}
          <Route
            path="/superadmin"
            element={
              <ProtectedRoute minRole="superadmin">
                <SuperAdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Admin + Super Admin mogą wejść na /admin */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute minRole="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/routes"
            element={
              <ProtectedRoute minRole="admin">
                <AdminRoutes />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/planned-routes"
            element={
              <ProtectedRoute minRole="admin">
                <AdminPlannedRoutes />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/vehicles"
            element={
              <ProtectedRoute minRole="admin">
                <AdminVehicles />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/drivers"
            element={
              <ProtectedRoute minRole="admin">
                <AdminDrivers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute minRole="admin">
                <AdminUsers />
              </ProtectedRoute>
            }
          />

          {/* Ustawienia — dostępne dla każdego zalogowanego */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    </AppShell>
  );
}
