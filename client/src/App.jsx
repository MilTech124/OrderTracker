import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Layout/Navbar.jsx';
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

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'superadmin') return <Navigate to="/superadmin" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <UserDashboard />;
}

export default function App() {
  const { user } = useAuth();
  const location = useLocation();
  // Strony kierowcy renderują własny pełnoekranowy layout (bez adminowego Navbar).
  const isDriverArea = location.pathname.startsWith('/driver');

  if (isDriverArea) {
    return (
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
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          {/* Publiczna strona z instrukcją integracji API — bez logowania */}
          <Route path="/integracja" element={<IntegrationPage />} />

          <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />

          {/* Strona główna — przekierowanie wg roli */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <HomeRedirect />
              </ProtectedRoute>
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
      </main>
    </div>
  );
}
