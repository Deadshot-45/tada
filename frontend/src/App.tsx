import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { RegisterPage } from './pages/RegisterPage';

function ProtectedRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<EventsPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/bookings"
        element={user ? <MyBookingsPage /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/admin"
        element={user?.role === 'ADMIN' ? <AdminEventsPage /> : <Navigate to="/" replace />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-8">
          <ProtectedRoutes />
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}
