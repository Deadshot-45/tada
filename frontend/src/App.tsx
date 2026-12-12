import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { EventBookingPage } from './pages/EventBookingPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { EventsPage } from './pages/EventsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { RegisterPage } from './pages/RegisterPage';

function InnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-[calc(100vh-61px)] bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-4 py-8">{children}</div>
    </main>
  );
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={
          <main className="min-h-[calc(100vh-61px)] bg-background text-foreground">
            <HomePage />
          </main>
        }
      />
      <Route
        path="/events"
        element={
          <InnerLayout>
            <EventsPage />
          </InnerLayout>
        }
      />
      <Route
        path="/events/:id"
        element={
          <InnerLayout>
            <EventDetailPage />
          </InnerLayout>
        }
      />
      <Route
        path="/events/:id/book"
        element={
          <InnerLayout>
            <EventBookingPage />
          </InnerLayout>
        }
      />
      <Route
        path="/login"
        element={
          <InnerLayout>
            <LoginPage />
          </InnerLayout>
        }
      />
      <Route
        path="/register"
        element={
          <InnerLayout>
            <RegisterPage />
          </InnerLayout>
        }
      />
      <Route
        path="/bookings"
        element={
          <InnerLayout>
            {user ? <MyBookingsPage /> : <Navigate to="/login" replace />}
          </InnerLayout>
        }
      />
      <Route
        path="/admin"
        element={
          <InnerLayout>
            {user?.role === 'ADMIN' ? <AdminEventsPage /> : <Navigate to="/" replace />}
          </InnerLayout>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Navbar />
          <AppRoutes />
          <Footer />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
