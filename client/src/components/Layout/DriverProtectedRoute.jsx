import { Navigate, useLocation } from 'react-router-dom';
import { useDriverAuth } from '../../context/DriverAuthContext.jsx';

// Guard dla stron kierowcy — niezależny od sesji admina/usera.
// Jeśli kierowca niezalogowany → /driver/login.
export default function DriverProtectedRoute({ children }) {
  const { driver } = useDriverAuth();
  const location = useLocation();

  if (!driver) {
    return <Navigate to="/driver/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
