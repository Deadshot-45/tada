import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import { TicketIconLoader, TicketPageLoader } from "./components/TicketLoader";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";

const HomePage = lazy(() =>
  import("./pages/home/HomePage").then((m) => ({ default: m.HomePage })),
);
const EventsPage = lazy(() =>
  import("./pages/events/EventsPage").then((m) => ({ default: m.EventsPage })),
);
const EventDetailPage = lazy(() =>
  import("./pages/events/details/EventDetailPage").then((m) => ({
    default: m.EventDetailPage,
  })),
);
const EventBookingPage = lazy(() =>
  import("./pages/events/id/EventBookingPage").then((m) => ({
    default: m.EventBookingPage,
  })),
);
const CheckoutPage = lazy(() =>
  import("./pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage })),
);
const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("./pages/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const MyBookingsPage = lazy(() =>
  import("./pages/bookings/MyBookingsPage").then((m) => ({
    default: m.MyBookingsPage,
  })),
);
const AdminEventsPage = lazy(() =>
  import("./pages/AdminEventsPage").then((m) => ({
    default: m.AdminEventsPage,
  })),
);

function InnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-[calc(100vh-61px)] bg-background text-foreground">
      <div className="mx-auto max-w-7xl max-lg:px-4 py-8">
        <Suspense
          fallback={<TicketIconLoader className="min-h-[40vh] rounded-2xl" />}
        >
          {children}
        </Suspense>
      </div>
    </main>
  );
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Suspense fallback={<TicketPageLoader />}>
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
          path="/events/:id/checkout"
          element={
            <InnerLayout>
              <CheckoutPage />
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
              {user?.role === "ADMIN" ? (
                <AdminEventsPage />
              ) : (
                <Navigate to="/" replace />
              )}
            </InnerLayout>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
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
